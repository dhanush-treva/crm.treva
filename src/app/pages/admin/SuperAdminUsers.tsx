/**
 * SuperAdminUsers.tsx — Accounts / Companies page for Super Admin CRM
 * Loads real data from Supabase via crmService. Expandable row detail panel,
 * inline services management, Add Account sheet, PDF download, CSV upload/download.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Search, Plus, Download, Edit2, Trash2, Globe, Phone,
  Mail, MapPin, Building2, Users, DollarSign, Tag,
  ChevronDown, ChevronUp, ExternalLink, Loader2,
  PlusCircle, X, Pencil, Check, FileText, Calendar,
  Upload,
} from "lucide-react";
import { Button }   from "../../components/ui/button";
import { Input }    from "../../components/ui/input";
import { Badge }    from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Textarea } from "../../components/ui/textarea";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "../../components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select";
import { Separator } from "../../components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "../../components/ui/dropdown-menu";

import {
  getAccounts, createAccount, updateAccount, deleteAccount,
  getServices, upsertService, deleteService,
  CRMAccount, CRMService,
} from "../../../lib/crmService";

// ── Constants ────────────────────────────────────────────────────────────────

const INDUSTRIES = ["All", "Technology", "Marketing", "Finance", "Retail", "Healthcare", "Other"];

const SERVICE_TYPES = ["active", "requested", "paused", "cancelled"] as const;
type ServiceType = typeof SERVICE_TYPES[number];

const SERVICE_TYPE_STYLES: Record<ServiceType, string> = {
  active:    "bg-green-100 text-green-700 border-green-200",
  requested: "bg-amber-100 text-amber-700 border-amber-200",
  paused:    "bg-gray-100  text-gray-600  border-gray-200",
  cancelled: "bg-red-100   text-red-600   border-red-200",
};

const EMPTY_ACCOUNT: Omit<CRMAccount, "id" | "created_at"> = {
  account_name: "", industry: "", website: "", phone: "", email: "",
  address: "", city: "", state: "", country: "", logo_url: "",
  tags: [], annual_revenue: undefined, employees_count: undefined,
  business_type: "", notes: "",
};

const EMPTY_SERVICE: Omit<CRMService, "id"> = {
  account_id: 0, service_name: "", service_type: "active",
  monthly_cost: undefined, start_date: "", notes: "",
};

// Country → phone prefix mapping
const COUNTRY_PHONE_PREFIX: Record<string, string> = {
  india: "+91",
  usa: "+1",
  "united states": "+1",
  uk: "+44",
  "united kingdom": "+44",
  uae: "+971",
  singapore: "+65",
};

function getPhonePrefix(country: string): string | null {
  return COUNTRY_PHONE_PREFIX[country.trim().toLowerCase()] ?? null;
}

// CSV column order for bulk upload / download
const CSV_HEADERS = [
  "account_name", "industry", "website", "phone", "email",
  "address", "city", "state", "country", "business_type",
  "annual_revenue", "employees_count", "tags", "notes",
] as const;

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtCurrency(v?: number) {
  if (v == null) return "—";
  return `₹${Number(v).toLocaleString("en-IN")}`;
}

function fmtDate(s?: string) {
  if (!s) return "—";
  try { return new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return s; }
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? "").join("");
}

/** Escape a single CSV cell value. */
function csvCell(v: string | number | undefined | null): string {
  if (v == null) return "";
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// ── Service Badge ─────────────────────────────────────────────────────────────

function ServiceTypeBadge({ type }: { type?: string }) {
  const t = (type ?? "active") as ServiceType;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${SERVICE_TYPE_STYLES[t] ?? SERVICE_TYPE_STYLES.active}`}>
      {t}
    </span>
  );
}

// ── Inline Service Row ────────────────────────────────────────────────────────

interface ServiceRowProps {
  service: CRMService;
  onSave: (s: CRMService) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

function ServiceRow({ service, onSave, onDelete }: ServiceRowProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState<CRMService>({ ...service });
  const [saving, setSaving]   = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave(form);
    setSaving(false);
    setEditing(false);
  };

  if (editing) {
    return (
      <tr className="bg-blue-50/40">
        <td className="px-3 py-2">
          <Input
            className="h-7 text-xs"
            value={form.service_name}
            onChange={e => setForm(f => ({ ...f, service_name: e.target.value }))}
          />
        </td>
        <td className="px-3 py-2">
          <Select value={form.service_type ?? "active"} onValueChange={v => setForm(f => ({ ...f, service_type: v }))}>
            <SelectTrigger className="h-7 text-xs w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SERVICE_TYPES.map(t => (
                <SelectItem key={t} value={t} className="capitalize text-xs">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className="px-3 py-2">
          <Input
            type="number"
            className="h-7 text-xs w-24"
            value={form.monthly_cost ?? ""}
            onChange={e => setForm(f => ({ ...f, monthly_cost: e.target.value ? Number(e.target.value) : undefined }))}
          />
        </td>
        <td className="px-3 py-2">
          <Input
            type="date"
            className="h-7 text-xs"
            value={form.start_date ?? ""}
            onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
          />
        </td>
        <td className="px-3 py-2">
          <Input
            className="h-7 text-xs"
            value={form.notes ?? ""}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
          />
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-1">
            <button onClick={handleSave} disabled={saving} className="p-1 hover:bg-green-100 rounded text-green-600">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            </button>
            <button onClick={() => { setEditing(false); setForm({ ...service }); }} className="p-1 hover:bg-gray-100 rounded text-gray-500">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-muted/20 group">
      <td className="px-3 py-2 text-xs font-medium">{service.service_name}</td>
      <td className="px-3 py-2"><ServiceTypeBadge type={service.service_type} /></td>
      <td className="px-3 py-2 text-xs">{fmtCurrency(service.monthly_cost)}<span className="text-muted-foreground">/mo</span></td>
      <td className="px-3 py-2 text-xs text-muted-foreground">{fmtDate(service.start_date)}</td>
      <td className="px-3 py-2 text-xs text-muted-foreground max-w-[160px] truncate">{service.notes ?? "—"}</td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => setEditing(true)} className="p-1 hover:bg-muted rounded">
            <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button
            onClick={() => service.id != null && onDelete(service.id)}
            className="p-1 hover:bg-red-50 rounded"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-400" />
          </button>
        </div>
      </td>
    </tr>
  );
}

// ── Add Service Form ──────────────────────────────────────────────────────────

interface AddServiceFormProps {
  accountId: number;
  onSave: (s: CRMService) => Promise<void>;
  onCancel: () => void;
}

function AddServiceForm({ accountId, onSave, onCancel }: AddServiceFormProps) {
  const [form, setForm] = useState<CRMService>({ ...EMPTY_SERVICE, account_id: accountId });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.service_name.trim()) return;
    setSaving(true);
    await onSave(form);
    setSaving(false);
  };

  return (
    <tr className="bg-blue-50/40 border-t border-blue-100">
      <td className="px-3 py-2">
        <Input
          className="h-7 text-xs"
          placeholder="Service name"
          value={form.service_name}
          onChange={e => setForm(f => ({ ...f, service_name: e.target.value }))}
        />
      </td>
      <td className="px-3 py-2">
        <Select value={form.service_type ?? "active"} onValueChange={v => setForm(f => ({ ...f, service_type: v }))}>
          <SelectTrigger className="h-7 text-xs w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SERVICE_TYPES.map(t => (
              <SelectItem key={t} value={t} className="capitalize text-xs">{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="px-3 py-2">
        <Input
          type="number"
          className="h-7 text-xs w-24"
          placeholder="Cost"
          value={form.monthly_cost ?? ""}
          onChange={e => setForm(f => ({ ...f, monthly_cost: e.target.value ? Number(e.target.value) : undefined }))}
        />
      </td>
      <td className="px-3 py-2">
        <Input
          type="date"
          className="h-7 text-xs"
          value={form.start_date ?? ""}
          onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
        />
      </td>
      <td className="px-3 py-2">
        <Input
          className="h-7 text-xs"
          placeholder="Notes"
          value={form.notes ?? ""}
          onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
        />
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1">
          <button onClick={handleSave} disabled={saving} className="p-1 hover:bg-green-100 rounded text-green-600">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          </button>
          <button onClick={onCancel} className="p-1 hover:bg-gray-100 rounded text-gray-500">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}

// ── Expanded Row Detail ────────────────────────────────────────────────────────

interface ExpandedRowProps {
  account: CRMAccount;
  onEdit: (a: CRMAccount) => void;
  onDelete: (a: CRMAccount) => void;
}

function ExpandedRow({ account, onEdit, onDelete }: ExpandedRowProps) {
  const [services, setServices]     = useState<CRMService[]>([]);
  const [loadingSvc, setLoadingSvc] = useState(true);
  const [showAddSvc, setShowAddSvc] = useState(false);
  const [activeTab, setActiveTab]   = useState<"details" | "services">("details");

  useEffect(() => {
    if (account.id == null) return;
    setLoadingSvc(true);
    getServices(account.id).then(data => {
      setServices(data);
      setLoadingSvc(false);
    });
  }, [account.id]);

  const handleSaveService = async (s: CRMService) => {
    await upsertService(s);
    if (account.id) {
      const fresh = await getServices(account.id);
      setServices(fresh);
    }
    setShowAddSvc(false);
  };

  const handleDeleteService = async (id: number) => {
    await deleteService(id);
    setServices(prev => prev.filter(s => s.id !== id));
  };

  return (
    <tr>
      <td colSpan={7} className="p-0 bg-slate-50 border-b border-slate-200">
        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-lg font-bold text-blue-700 flex-shrink-0">
                {initials(account.account_name)}
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">{account.account_name}</h2>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {account.industry && (
                    <Badge variant="outline" className="text-[10px] capitalize">{account.industry}</Badge>
                  )}
                  {account.business_type && (
                    <span className="text-xs text-muted-foreground">{account.business_type}</span>
                  )}
                  {account.website && (
                    <a
                      href={account.website.startsWith("http") ? account.website : `https://${account.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {account.website}
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="gap-1.5 text-xs h-7" onClick={() => onEdit(account)}>
                <Edit2 className="w-3 h-3" /> Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs h-7 text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
                onClick={() => onDelete(account)}
              >
                <Trash2 className="w-3 h-3" /> Delete
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-4 border-b border-border">
            {(["details", "services"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors border-b-2 -mb-px ${
                  activeTab === tab
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab}
                {tab === "services" && services.length > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary/10 text-primary text-[9px] font-bold">
                    {services.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Details Tab */}
          {activeTab === "details" && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4">
              <DetailField icon={<Mail className="w-3.5 h-3.5" />}    label="Email"           value={account.email} />
              <DetailField icon={<Phone className="w-3.5 h-3.5" />}   label="Phone"           value={account.phone} />
              <DetailField icon={<MapPin className="w-3.5 h-3.5" />}  label="Address"         value={account.address} />
              <DetailField                                              label="City"            value={account.city} />
              <DetailField                                              label="State"           value={account.state} />
              <DetailField                                              label="Country"         value={account.country} />
              <DetailField icon={<Building2 className="w-3.5 h-3.5" />} label="Business Type" value={account.business_type} />
              <DetailField
                icon={<DollarSign className="w-3.5 h-3.5" />}
                label="Annual Revenue"
                value={account.annual_revenue != null ? fmtCurrency(account.annual_revenue) : undefined}
              />
              <DetailField
                icon={<Users className="w-3.5 h-3.5" />}
                label="Employees"
                value={account.employees_count != null ? String(account.employees_count) : undefined}
              />
              <DetailField
                icon={<Calendar className="w-3.5 h-3.5" />}
                label="Created"
                value={fmtDate(account.created_at)}
              />
              {account.tags && account.tags.length > 0 && (
                <div className="col-span-2 space-y-1">
                  <p className="text-[10px] font-medium text-muted-foreground flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5" /> Tags
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {account.tags.map(t => (
                      <span key={t} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-medium">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {account.notes && (
                <div className="col-span-2 md:col-span-3 lg:col-span-4 space-y-1">
                  <p className="text-[10px] font-medium text-muted-foreground flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" /> Notes
                  </p>
                  <p className="text-xs text-foreground bg-white border border-border rounded p-2 whitespace-pre-wrap">{account.notes}</p>
                </div>
              )}
            </div>
          )}

          {/* Services Tab */}
          {activeTab === "services" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Services for this account</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs h-7"
                  onClick={() => setShowAddSvc(true)}
                >
                  <PlusCircle className="w-3 h-3" /> Add Service
                </Button>
              </div>

              {loadingSvc ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="rounded-lg border border-border overflow-hidden bg-white">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 border-b border-border">
                      <tr className="text-left text-[10px] text-muted-foreground">
                        <th className="px-3 py-2 font-medium">Service</th>
                        <th className="px-3 py-2 font-medium">Type</th>
                        <th className="px-3 py-2 font-medium">Monthly Cost</th>
                        <th className="px-3 py-2 font-medium">Start Date</th>
                        <th className="px-3 py-2 font-medium">Notes</th>
                        <th className="px-3 py-2 font-medium w-16"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {services.map(s => (
                        <ServiceRow
                          key={s.id}
                          service={s}
                          onSave={handleSaveService}
                          onDelete={handleDeleteService}
                        />
                      ))}
                      {showAddSvc && account.id != null && (
                        <AddServiceForm
                          accountId={account.id}
                          onSave={handleSaveService}
                          onCancel={() => setShowAddSvc(false)}
                        />
                      )}
                      {services.length === 0 && !showAddSvc && (
                        <tr>
                          <td colSpan={6} className="px-3 py-8 text-center text-xs text-muted-foreground">
                            No services yet. Click "Add Service" to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

// ── Detail Field Helper ────────────────────────────────────────────────────────

function DetailField({ icon, label, value }: { icon?: React.ReactNode; label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-medium text-muted-foreground flex items-center gap-1">
        {icon}{label}
      </p>
      <p className="text-xs text-foreground font-medium">{value}</p>
    </div>
  );
}

// ── Account Form Sheet ────────────────────────────────────────────────────────

interface AccountSheetProps {
  open: boolean;
  onClose: () => void;
  editing: CRMAccount | null;
  onSaved: () => void;
}

function AccountSheet({ open, onClose, editing, onSaved }: AccountSheetProps) {
  const [form, setForm]   = useState<Omit<CRMAccount, "id" | "created_at">>(EMPTY_ACCOUNT);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  useEffect(() => {
    if (editing) {
      const { id: _, created_at: __, ...rest } = editing;
      setForm({ ...EMPTY_ACCOUNT, ...rest });
    } else {
      setForm({ ...EMPTY_ACCOUNT });
    }
    setError("");
  }, [editing, open]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));

  /** When country changes, auto-set phone prefix if phone field is empty. */
  const handleCountryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCountry = e.target.value;
    setForm(f => {
      const prefix = getPhonePrefix(newCountry);
      const phoneEmpty = !f.phone || f.phone.trim() === "";
      return {
        ...f,
        country: newCountry,
        phone: phoneEmpty && prefix ? prefix + " " : f.phone,
      };
    });
  };

  const handleSave = async () => {
    if (!form.account_name.trim()) { setError("Account name is required."); return; }
    setSaving(true);
    setError("");
    try {
      if (editing?.id != null) {
        await updateAccount(editing.id, form);
      } else {
        await createAccount(form as CRMAccount);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent side="right" className="w-full max-w-xl overflow-y-auto">
        <SheetHeader className="pb-4">
          <SheetTitle>{editing ? "Edit Account" : "Add Account"}</SheetTitle>
        </SheetHeader>

        <div className="space-y-4 pb-6">
          {/* Basic */}
          <SectionLabel>Basic Information</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Account Name *" className="col-span-2">
              <Input className="h-8 text-sm" value={form.account_name} onChange={set("account_name")} placeholder="Acme Inc" />
            </FormField>
            <FormField label="Industry">
              <Select value={form.industry ?? ""} onValueChange={v => setForm(f => ({ ...f, industry: v }))}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="Select industry" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.filter(i => i !== "All").map(ind => (
                    <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Business Type">
              <Input className="h-8 text-sm" value={form.business_type ?? ""} onChange={set("business_type")} placeholder="B2B / SaaS / Enterprise" />
            </FormField>
            <FormField label="Website" className="col-span-2">
              <Input className="h-8 text-sm" value={form.website ?? ""} onChange={set("website")} placeholder="https://example.com" />
            </FormField>
          </div>

          <Separator />
          <SectionLabel>Contact Details</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Email">
              <Input type="email" className="h-8 text-sm" value={form.email ?? ""} onChange={set("email")} placeholder="info@example.com" />
            </FormField>
            <FormField label="Phone">
              <Input className="h-8 text-sm" value={form.phone ?? ""} onChange={set("phone")} placeholder="+91 98765 43210" />
            </FormField>
          </div>

          <Separator />
          <SectionLabel>Location</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Address" className="col-span-2">
              <Input className="h-8 text-sm" value={form.address ?? ""} onChange={set("address")} placeholder="123 Main Street" />
            </FormField>
            <FormField label="City">
              <Input className="h-8 text-sm" value={form.city ?? ""} onChange={set("city")} placeholder="Mumbai" />
            </FormField>
            <FormField label="State">
              <Input className="h-8 text-sm" value={form.state ?? ""} onChange={set("state")} placeholder="Maharashtra" />
            </FormField>
            <FormField label="Country" className="col-span-2">
              <Input
                className="h-8 text-sm"
                value={form.country ?? ""}
                onChange={handleCountryChange}
                placeholder="India"
              />
            </FormField>
          </div>

          <Separator />
          <SectionLabel>Financials & Size</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Annual Revenue (₹)">
              <Input
                type="number"
                className="h-8 text-sm"
                value={form.annual_revenue ?? ""}
                onChange={e => setForm(f => ({ ...f, annual_revenue: e.target.value ? Number(e.target.value) : undefined }))}
                placeholder="5000000"
              />
            </FormField>
            <FormField label="Employees Count">
              <Input
                type="number"
                className="h-8 text-sm"
                value={form.employees_count ?? ""}
                onChange={e => setForm(f => ({ ...f, employees_count: e.target.value ? Number(e.target.value) : undefined }))}
                placeholder="50"
              />
            </FormField>
          </div>

          <Separator />
          <SectionLabel>Other</SectionLabel>
          <FormField label="Tags (comma separated)">
            <Input
              className="h-8 text-sm"
              value={(form.tags ?? []).join(", ")}
              onChange={e => setForm(f => ({
                ...f,
                tags: e.target.value.split(",").map(t => t.trim()).filter(Boolean),
              }))}
              placeholder="High-Value, Enterprise"
            />
          </FormField>
          <FormField label="Notes">
            <Textarea
              className="text-sm resize-none"
              rows={3}
              value={form.notes ?? ""}
              onChange={set("notes")}
              placeholder="Any additional notes about this account…"
            />
          </FormField>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
              {editing ? "Save Changes" : "Add Account"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{children}</p>;
}

function FormField({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

// ── PDF Export ────────────────────────────────────────────────────────────────

function downloadAsPDF(accounts: CRMAccount[]) {
  const styles = `
    body { font-family: sans-serif; font-size: 12px; color: #111; }
    h1   { font-size: 18px; margin-bottom: 4px; }
    p    { margin: 2px 0; color: #555; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { background: #f3f4f6; text-align: left; padding: 6px 8px; font-size: 11px; border: 1px solid #e5e7eb; }
    td { padding: 6px 8px; font-size: 11px; border: 1px solid #e5e7eb; vertical-align: top; }
    tr:nth-child(even) td { background: #f9fafb; }
  `;
  const rows = accounts.map(a => `
    <tr>
      <td><strong>${a.account_name}</strong></td>
      <td>${a.industry ?? "—"}</td>
      <td>${a.email ?? "—"}</td>
      <td>${a.phone ?? "—"}</td>
      <td>${a.website ?? "—"}</td>
      <td>${a.city ?? "—"}${a.city && a.country ? ", " : ""}${a.country ?? ""}</td>
      <td>${a.annual_revenue != null ? fmtCurrency(a.annual_revenue) : "—"}</td>
      <td>${a.employees_count ?? "—"}</td>
      <td>${fmtDate(a.created_at)}</td>
    </tr>
  `).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Accounts</title><style>${styles}</style></head>
  <body>
    <h1>Accounts</h1>
    <p>Exported on ${new Date().toLocaleDateString("en-IN")} · ${accounts.length} account${accounts.length !== 1 ? "s" : ""}</p>
    <table>
      <thead><tr>
        <th>Name</th><th>Industry</th><th>Email</th><th>Phone</th>
        <th>Website</th><th>Location</th><th>Revenue</th><th>Employees</th><th>Created</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); }, 400);
}

// ── CSV Export ────────────────────────────────────────────────────────────────

function downloadAsCSV(accounts: CRMAccount[]) {
  const header = CSV_HEADERS.join(",");
  const rows = accounts.map(a =>
    [
      csvCell(a.account_name),
      csvCell(a.industry),
      csvCell(a.website),
      csvCell(a.phone),
      csvCell(a.email),
      csvCell(a.address),
      csvCell(a.city),
      csvCell(a.state),
      csvCell(a.country),
      csvCell(a.business_type),
      csvCell(a.annual_revenue),
      csvCell(a.employees_count),
      csvCell((a.tags ?? []).join("; ")),
      csvCell(a.notes),
    ].join(",")
  );
  const csv = [header, ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `accounts_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ── CSV Parser ────────────────────────────────────────────────────────────────

/** Very simple RFC-4180-ish CSV parser (handles quoted fields). */
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter(l => l.trim() !== "");
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let inQuote = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuote) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') { inQuote = false; }
        else { cur += ch; }
      } else {
        if (ch === '"') { inQuote = true; }
        else if (ch === ",") { cells.push(cur); cur = ""; }
        else { cur += ch; }
      }
    }
    cells.push(cur);
    return cells;
  };

  const headers = splitRow(lines[0]).map(h => h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const values = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = (values[i] ?? "").trim(); });
    return obj;
  });
}

function csvRowToAccount(row: Record<string, string>): Omit<CRMAccount, "id" | "created_at"> {
  return {
    account_name: row["account_name"] ?? "",
    industry: row["industry"] ?? "",
    website: row["website"] ?? "",
    phone: row["phone"] ?? "",
    email: row["email"] ?? "",
    address: row["address"] ?? "",
    city: row["city"] ?? "",
    state: row["state"] ?? "",
    country: row["country"] ?? "",
    business_type: row["business_type"] ?? "",
    annual_revenue: row["annual_revenue"] ? Number(row["annual_revenue"]) : undefined,
    employees_count: row["employees_count"] ? Number(row["employees_count"]) : undefined,
    tags: row["tags"] ? row["tags"].split(";").map(t => t.trim()).filter(Boolean) : [],
    notes: row["notes"] ?? "",
    logo_url: "",
  };
}

// ── CSV Preview Modal ─────────────────────────────────────────────────────────

interface CSVPreviewModalProps {
  rows: Omit<CRMAccount, "id" | "created_at">[];
  onConfirm: () => void;
  onCancel: () => void;
  importing: boolean;
  progress: string;
}

function CSVPreviewModal({ rows, onConfirm, onCancel, importing, progress }: CSVPreviewModalProps) {
  const preview = rows.slice(0, 5);
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-2xl p-6 space-y-4 max-h-[80vh] flex flex-col">
        <div>
          <h3 className="font-semibold text-sm">Import Accounts from CSV</h3>
          <p className="text-xs text-muted-foreground mt-1">
            {rows.length} account{rows.length !== 1 ? "s" : ""} found.
            {rows.length > 5 ? ` Showing first 5 rows.` : ""}
          </p>
        </div>

        <div className="overflow-x-auto flex-1 min-h-0">
          <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
            <thead className="bg-muted/40 border-b border-border">
              <tr className="text-left text-[10px] text-muted-foreground">
                <th className="px-2 py-1.5 font-medium">Name</th>
                <th className="px-2 py-1.5 font-medium">Industry</th>
                <th className="px-2 py-1.5 font-medium">Email</th>
                <th className="px-2 py-1.5 font-medium">Phone</th>
                <th className="px-2 py-1.5 font-medium">Country</th>
                <th className="px-2 py-1.5 font-medium">Business Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {preview.map((r, i) => (
                <tr key={i} className="hover:bg-muted/20">
                  <td className="px-2 py-1.5 font-medium">{r.account_name || <span className="text-red-400 italic">missing</span>}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{r.industry || "—"}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{r.email || "—"}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{r.phone || "—"}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{r.country || "—"}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{r.business_type || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {importing && progress && (
          <p className="text-xs text-blue-600 font-medium">{progress}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={importing}>Cancel</Button>
          <Button size="sm" onClick={onConfirm} disabled={importing}>
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
            Import {rows.length} Account{rows.length !== 1 ? "s" : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Toast helper ──────────────────────────────────────────────────────────────

interface ToastMsg { id: number; text: string; type: "success" | "error" | "info" }

function ToastContainer({ toasts, onDismiss }: { toasts: ToastMsg[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium pointer-events-auto transition-all
            ${t.type === "success" ? "bg-green-600 text-white" : t.type === "error" ? "bg-red-600 text-white" : "bg-gray-800 text-white"}`}
        >
          <span className="flex-1">{t.text}</span>
          <button onClick={() => onDismiss(t.id)} className="opacity-70 hover:opacity-100 ml-2">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function SuperAdminUsers() {
  const [accounts,    setAccounts]    = useState<CRMAccount[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState("");
  const [industry,    setIndustry]    = useState("All");
  const [expandedId,  setExpandedId]  = useState<number | null>(null);
  const [sheetOpen,   setSheetOpen]   = useState(false);
  const [editingAcc,  setEditingAcc]  = useState<CRMAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CRMAccount | null>(null);
  const [deleting,    setDeleting]    = useState(false);

  // CSV bulk upload state
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [csvPreviewRows,  setCsvPreviewRows]  = useState<Omit<CRMAccount, "id" | "created_at">[] | null>(null);
  const [csvImporting,    setCsvImporting]    = useState(false);
  const [csvProgress,     setCsvProgress]     = useState("");

  // Toast state
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const toastIdRef = useRef(0);

  const pushToast = useCallback((text: string, type: ToastMsg["type"] = "info") => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAccounts(search, industry === "All" ? "" : industry);
      setAccounts(data);
    } finally {
      setLoading(false);
    }
  }, [search, industry]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setEditingAcc(null); setSheetOpen(true); };
  const openEdit = (a: CRMAccount) => { setEditingAcc(a); setSheetOpen(true); };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    await deleteAccount(deleteTarget.id, deleteTarget.account_name);
    setDeleteTarget(null);
    setDeleting(false);
    if (expandedId === deleteTarget.id) setExpandedId(null);
    await load();
  };

  const toggleExpand = (id?: number) => {
    if (id == null) return;
    setExpandedId(prev => (prev === id ? null : id));
  };

  // ── CSV Upload Handlers ──

  const handleCSVButtonClick = () => {
    csvInputRef.current?.click();
  };

  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so same file can be re-selected
    e.target.value = "";
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const parsed = parseCSV(text);
      const rows = parsed
        .map(csvRowToAccount)
        .filter(r => r.account_name.trim() !== "");
      if (rows.length === 0) {
        pushToast("No valid rows found in CSV. Ensure 'account_name' column is present.", "error");
        return;
      }
      setCsvPreviewRows(rows);
    };
    reader.readAsText(file);
  };

  const handleCSVImportConfirm = async () => {
    if (!csvPreviewRows) return;
    setCsvImporting(true);
    let success = 0;
    let failed = 0;
    for (let i = 0; i < csvPreviewRows.length; i++) {
      setCsvProgress(`Importing ${i + 1} of ${csvPreviewRows.length}…`);
      try {
        await createAccount(csvPreviewRows[i] as CRMAccount);
        success++;
      } catch {
        failed++;
      }
    }
    setCsvImporting(false);
    setCsvProgress("");
    setCsvPreviewRows(null);
    await load();
    if (failed === 0) {
      pushToast(`Successfully imported ${success} account${success !== 1 ? "s" : ""}.`, "success");
    } else {
      pushToast(`Imported ${success} account${success !== 1 ? "s" : ""}; ${failed} failed.`, "error");
    }
  };

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Accounts</h1>
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading…" : `${accounts.length} account${accounts.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Hidden CSV file input */}
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleCSVFileChange}
          />

          {/* CSV Upload Button */}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={handleCSVButtonClick}
          >
            <Upload className="w-3.5 h-3.5" /> Upload CSV
          </Button>

          {/* Download Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={loading || accounts.length === 0}
              >
                <Download className="w-3.5 h-3.5" /> Download <ChevronDown className="w-3 h-3 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                className="text-xs gap-2 cursor-pointer"
                onClick={() => downloadAsCSV(accounts)}
              >
                <Download className="w-3.5 h-3.5" /> Download CSV
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-xs gap-2 cursor-pointer"
                onClick={() => downloadAsPDF(accounts)}
              >
                <FileText className="w-3.5 h-3.5" /> Download PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button size="sm" className="gap-1.5 text-xs" onClick={openAdd}>
            <Plus className="w-3.5 h-3.5" /> Add Account
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by name or email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 w-64 text-xs"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Industry:</span>
          <Select value={industry} onValueChange={setIndustry}>
            <SelectTrigger className="h-8 text-xs w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map(ind => (
                <SelectItem key={ind} value={ind} className="text-xs">{ind}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b border-border">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium w-8"></th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Industry</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span className="text-xs">Loading accounts…</span>
                      </div>
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Building2 className="w-8 h-8 opacity-30" />
                        <p className="text-sm font-medium">No accounts found</p>
                        <p className="text-xs">Try adjusting your search or filter, or add a new account.</p>
                        <Button size="sm" className="mt-2 gap-1.5 text-xs" onClick={openAdd}>
                          <Plus className="w-3.5 h-3.5" /> Add Account
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  accounts.map(a => (
                    <>
                      <tr
                        key={`row-${a.id}`}
                        className={`hover:bg-muted/20 transition-colors cursor-pointer select-none ${expandedId === a.id ? "bg-blue-50/50" : ""}`}
                        onClick={() => toggleExpand(a.id)}
                      >
                        <td className="px-4 py-3 w-8">
                          {expandedId === a.id
                            ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                          }
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700 flex-shrink-0">
                              {initials(a.account_name)}
                            </div>
                            <span className="font-medium text-sm">{a.account_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {a.industry
                            ? <Badge variant="outline" className="text-[10px] capitalize">{a.industry}</Badge>
                            : <span className="text-xs text-muted-foreground">—</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {a.email
                            ? <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{a.email}</span>
                            : "—"
                          }
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {a.phone
                            ? <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{a.phone}</span>
                            : "—"
                          }
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {[a.city, a.country].filter(Boolean).join(", ") || "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {fmtDate(a.created_at)}
                        </td>
                      </tr>
                      {expandedId === a.id && (
                        <ExpandedRow
                          key={`exp-${a.id}`}
                          account={a}
                          onEdit={openEdit}
                          onDelete={setDeleteTarget}
                        />
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add / Edit Sheet */}
      <AccountSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        editing={editingAcc}
        onSaved={load}
      />

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">Delete Account</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Are you sure you want to delete <strong>{deleteTarget.account_name}</strong>?
                  This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Preview Modal */}
      {csvPreviewRows && (
        <CSVPreviewModal
          rows={csvPreviewRows}
          onConfirm={handleCSVImportConfirm}
          onCancel={() => { setCsvPreviewRows(null); setCsvProgress(""); }}
          importing={csvImporting}
          progress={csvProgress}
        />
      )}

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
