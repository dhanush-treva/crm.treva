/**
 * SuperAdminOutlets.tsx — Contacts page for the Super Admin CRM.
 * Loads from Supabase via crmService, supports pagination, search,
 * status filter (dropdown), add/edit sheet, expandable rows, PDF export,
 * CSV download, CSV bulk upload, Kanban view, and account dropdown.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Search, Plus, Download, Mail, Phone, Smartphone,
  Edit2, Trash2, Tag, Building2, Briefcase, Globe,
  ChevronDown, ChevronUp, Loader2, User, StickyNote,
  Calendar, ChevronLeft, ChevronRight, LayoutList, Columns,
  Upload, FileText,
} from "lucide-react";

import {
  getContacts,
  createContact,
  updateContact,
  deleteContact,
  CRMContact,
  getAccounts,
  CRMAccount,
} from "../../../lib/crmService";

import { Button }   from "../../components/ui/button";
import { Input }    from "../../components/ui/input";
import { Badge }    from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from "../../components/ui/sheet";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "../../components/ui/select";
import { Label }    from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";

// ── Constants ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

const ALL_STATUSES = ["All", "New", "Contacted", "Qualified", "Demo", "Won", "Lost"] as const;
type ContactStatus = "New" | "Contacted" | "Qualified" | "Demo" | "Won" | "Lost";

const KANBAN_STATUSES: ContactStatus[] = ["New", "Contacted", "Qualified", "Demo", "Won", "Lost"];

const STATUS_STYLES: Record<string, string> = {
  New:        "bg-blue-100 text-blue-700 border-blue-200",
  Contacted:  "bg-sky-100 text-sky-700 border-sky-200",
  Qualified:  "bg-purple-100 text-purple-700 border-purple-200",
  Demo:       "bg-orange-100 text-orange-700 border-orange-200",
  Won:        "bg-green-100 text-green-700 border-green-200",
  Lost:       "bg-red-100 text-red-700 border-red-200",
};

const INDUSTRIES = [
  "Technology", "Finance", "Healthcare", "Insurance", "Retail",
  "Hospitality", "Apparel", "Manufacturing", "Education", "Other",
];

const SOURCES = [
  "Website", "Referral", "Campaign", "Organic", "Social Media",
  "Cold Call", "Email", "Event", "Other",
];

const COUNTRY_CODES = [
  { label: "+91 (IN)", value: "+91" },
  { label: "+1 (US)",  value: "+1"  },
  { label: "+44 (UK)", value: "+44" },
  { label: "+971 (UAE)", value: "+971" },
  { label: "+65 (SG)", value: "+65" },
];

const EMPTY_FORM: Omit<CRMContact, "id" | "created_at" | "account_name"> = {
  first_name: "",
  last_name:  "",
  email:      "",
  phone:      "",
  mobile:     "",
  job_title:  "",
  account_id: null,
  industry:   "",
  source:     "",
  tags:       [],
  status:     "New",
  notes:      "",
};

// ── Status Badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  const cls = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}

// ── Expanded Row Detail Panel ─────────────────────────────────────────────────

function ContactDetailPanel({
  contact,
  onEdit,
  onDelete,
}: {
  contact: CRMContact;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const fullName = `${contact.first_name} ${contact.last_name ?? ""}`.trim();

  return (
    <div className="bg-muted/30 border-t border-border px-6 py-5 animate-in slide-in-from-top-1 duration-200">
      {/* Top row: name + actions */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0">
            {contact.first_name?.[0]?.toUpperCase()}
            {contact.last_name?.[0]?.toUpperCase()}
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">{fullName}</h3>
            {contact.job_title && (
              <p className="text-sm text-muted-foreground">{contact.job_title}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs" onClick={onEdit}>
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 h-8 text-xs text-red-600 border-red-200 hover:bg-red-50"
            onClick={onDelete}
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </Button>
        </div>
      </div>

      {/* Detail grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4">
        {contact.account_name && (
          <DetailItem icon={<Building2 className="w-3.5 h-3.5" />} label="Company">
            {contact.account_name}
          </DetailItem>
        )}
        {contact.email && (
          <DetailItem icon={<Mail className="w-3.5 h-3.5" />} label="Email">
            <a href={`mailto:${contact.email}`} className="text-primary hover:underline">
              {contact.email}
            </a>
          </DetailItem>
        )}
        {contact.phone && (
          <DetailItem icon={<Phone className="w-3.5 h-3.5" />} label="Phone">
            {contact.phone}
          </DetailItem>
        )}
        {contact.mobile && (
          <DetailItem icon={<Smartphone className="w-3.5 h-3.5" />} label="Mobile">
            {contact.mobile}
          </DetailItem>
        )}
        {contact.industry && (
          <DetailItem icon={<Briefcase className="w-3.5 h-3.5" />} label="Industry">
            {contact.industry}
          </DetailItem>
        )}
        {contact.source && (
          <DetailItem icon={<Globe className="w-3.5 h-3.5" />} label="Source">
            {contact.source}
          </DetailItem>
        )}
        {contact.status && (
          <DetailItem icon={<User className="w-3.5 h-3.5" />} label="Status">
            <StatusBadge status={contact.status} />
          </DetailItem>
        )}
        {contact.created_at && (
          <DetailItem icon={<Calendar className="w-3.5 h-3.5" />} label="Created">
            {new Date(contact.created_at).toLocaleDateString("en-IN", {
              day: "2-digit", month: "short", year: "numeric",
            })}
          </DetailItem>
        )}
      </div>

      {/* Tags */}
      {contact.tags && contact.tags.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5" /> Tags
          </p>
          <div className="flex flex-wrap gap-1.5">
            {contact.tags.map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs border border-slate-200"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {contact.notes && (
        <div className="mt-4">
          <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
            <StickyNote className="w-3.5 h-3.5" /> Notes
          </p>
          <p className="text-sm text-foreground/80 bg-background border border-border rounded-md px-3 py-2 whitespace-pre-wrap">
            {contact.notes}
          </p>
        </div>
      )}
    </div>
  );
}

function DetailItem({
  icon, label, children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1 mb-0.5 uppercase tracking-wide">
        {icon} {label}
      </p>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}

// ── Contact Form Sheet ────────────────────────────────────────────────────────

function ContactFormSheet({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: CRMContact | null;
  onSaved: () => void;
}) {
  const isEdit = !!initial?.id;
  const [form, setForm] = useState<Omit<CRMContact, "id" | "created_at" | "account_name">>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState<CRMAccount[]>([]);
  const [accountError, setAccountError] = useState(false);
  const [phonePrefix, setPhonePrefix] = useState("+91");
  const [mobilePrefix, setMobilePrefix] = useState("+91");
  const [rawPhone, setRawPhone] = useState("");
  const [rawMobile, setRawMobile] = useState("");

  // Load accounts when sheet opens
  useEffect(() => {
    if (open) {
      getAccounts().then((data) => setAccounts(data)).catch(() => setAccounts([]));
      if (initial) {
        const { id: _id, created_at: _ca, account_name: _an, ...rest } = initial;
        setForm({ ...EMPTY_FORM, ...rest });
        // Parse existing phone prefix
        const matchPhone = (rest.phone ?? "").match(/^(\+\d+)\s*(.*)/);
        if (matchPhone) {
          setPhonePrefix(matchPhone[1]);
          setRawPhone(matchPhone[2]);
        } else {
          setPhonePrefix("+91");
          setRawPhone(rest.phone ?? "");
        }
        const matchMobile = (rest.mobile ?? "").match(/^(\+\d+)\s*(.*)/);
        if (matchMobile) {
          setMobilePrefix(matchMobile[1]);
          setRawMobile(matchMobile[2]);
        } else {
          setMobilePrefix("+91");
          setRawMobile(rest.mobile ?? "");
        }
      } else {
        setForm(EMPTY_FORM);
        setPhonePrefix("+91");
        setMobilePrefix("+91");
        setRawPhone("");
        setRawMobile("");
      }
      setAccountError(false);
    }
  }, [open, initial]);

  const set = (key: keyof typeof form, value: unknown) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    if (!form.first_name.trim()) return;
    if (!form.account_id) {
      setAccountError(true);
      return;
    }
    setAccountError(false);
    setSaving(true);
    const phoneVal = rawPhone.trim() ? `${phonePrefix} ${rawPhone.trim()}` : "";
    const mobileVal = rawMobile.trim() ? `${mobilePrefix} ${rawMobile.trim()}` : "";
    const payload = { ...form, phone: phoneVal, mobile: mobileVal };
    try {
      if (isEdit && initial?.id) {
        await updateContact(initial.id, payload);
      } else {
        await createContact(payload);
      }
      onSaved();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-2">
          <SheetTitle>{isEdit ? "Edit Contact" : "Add Contact"}</SheetTitle>
        </SheetHeader>

        <div className="px-4 pb-4 space-y-4">
          {/* Name row */}
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First Name *">
              <Input
                className="h-9 text-sm"
                placeholder="Jane"
                value={form.first_name}
                onChange={(e) => set("first_name", e.target.value)}
              />
            </FormField>
            <FormField label="Last Name">
              <Input
                className="h-9 text-sm"
                placeholder="Doe"
                value={form.last_name ?? ""}
                onChange={(e) => set("last_name", e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Email">
            <Input
              type="email"
              className="h-9 text-sm"
              placeholder="jane@example.com"
              value={form.email ?? ""}
              onChange={(e) => set("email", e.target.value)}
            />
          </FormField>

          {/* Phone with prefix */}
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Phone">
              <div className="flex gap-1">
                <Select value={phonePrefix} onValueChange={setPhonePrefix}>
                  <SelectTrigger className="h-9 w-24 text-xs flex-shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_CODES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="h-9 text-sm flex-1 min-w-0"
                  placeholder="555 000 0000"
                  value={rawPhone}
                  onChange={(e) => setRawPhone(e.target.value)}
                />
              </div>
            </FormField>
            <FormField label="Mobile">
              <div className="flex gap-1">
                <Select value={mobilePrefix} onValueChange={setMobilePrefix}>
                  <SelectTrigger className="h-9 w-24 text-xs flex-shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_CODES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="h-9 text-sm flex-1 min-w-0"
                  placeholder="555 000 0001"
                  value={rawMobile}
                  onChange={(e) => setRawMobile(e.target.value)}
                />
              </div>
            </FormField>
          </div>

          <FormField label="Job Title">
            <Input
              className="h-9 text-sm"
              placeholder="CEO"
              value={form.job_title ?? ""}
              onChange={(e) => set("job_title", e.target.value)}
            />
          </FormField>

          {/* Account dropdown */}
          <FormField label="Account *">
            <Select
              value={form.account_id != null ? String(form.account_id) : ""}
              onValueChange={(v) => {
                set("account_id", v ? Number(v) : null);
                setAccountError(false);
              }}
            >
              <SelectTrigger
                size="sm"
                className={`text-sm ${accountError ? "border-red-500 focus:ring-red-500" : ""}`}
              >
                <SelectValue placeholder="Select account…" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem key={acc.id} value={String(acc.id)}>
                    {acc.name}
                  </SelectItem>
                ))}
                {accounts.length === 0 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground">No accounts found</div>
                )}
                <div className="border-t border-border mt-1 pt-1">
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 text-xs text-primary hover:bg-muted/60 flex items-center gap-1"
                    onClick={() => {
                      const name = window.prompt("New account name:");
                      if (name?.trim()) {
                        import("../../../lib/crmService").then(({ createAccount }) => {
                          createAccount({ name: name.trim() } as CRMAccount).then((newAcc) => {
                            if (newAcc?.id) {
                              setAccounts((prev) => [...prev, newAcc as CRMAccount]);
                              set("account_id", newAcc.id);
                              setAccountError(false);
                            }
                          });
                        });
                      }
                    }}
                  >
                    <Plus className="w-3 h-3" /> Create New Account
                  </button>
                </div>
              </SelectContent>
            </Select>
            {accountError && (
              <p className="text-xs text-red-500 mt-1">Please select or create an account</p>
            )}
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Industry">
              <Select value={form.industry ?? ""} onValueChange={(v) => set("industry", v)}>
                <SelectTrigger size="sm" className="text-sm">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((i) => (
                    <SelectItem key={i} value={i}>{i}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Source">
              <Select value={form.source ?? ""} onValueChange={(v) => set("source", v)}>
                <SelectTrigger size="sm" className="text-sm">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {SOURCES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField label="Status">
            <Select value={form.status ?? "New"} onValueChange={(v) => set("status", v as ContactStatus)}>
              <SelectTrigger size="sm" className="text-sm">
                <SelectValue placeholder="Select status…" />
              </SelectTrigger>
              <SelectContent>
                {(["New", "Contacted", "Qualified", "Demo", "Won", "Lost"] as ContactStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Tags (comma separated)">
            <Input
              className="h-9 text-sm"
              placeholder="Decision maker, High-Value"
              value={(form.tags ?? []).join(", ")}
              onChange={(e) =>
                set("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))
              }
            />
          </FormField>

          <FormField label="Notes">
            <Textarea
              className="text-sm min-h-[80px] resize-none"
              placeholder="Add any notes about this contact…"
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </FormField>
        </div>

        <SheetFooter className="border-t border-border pt-3">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !form.first_name.trim()}>
            {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
            {isEdit ? "Save Changes" : "Add Contact"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

// ── CSV Bulk Upload Modal ──────────────────────────────────────────────────────

const CSV_COLUMNS = [
  "first_name", "last_name", "email", "phone", "mobile",
  "job_title", "industry", "source", "status", "tags", "notes",
] as const;

type CSVRow = Partial<Record<typeof CSV_COLUMNS[number], string>>;

function parseCSV(text: string): CSVRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ""));
  return lines.slice(1).map((line) => {
    const vals = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    const row: CSVRow = {};
    headers.forEach((h, i) => {
      if (CSV_COLUMNS.includes(h as typeof CSV_COLUMNS[number])) {
        (row as Record<string, string>)[h] = vals[i] ?? "";
      }
    });
    return row;
  });
}

function CSVUploadModal({
  rows,
  onConfirm,
  onCancel,
  uploading,
  progress,
}: {
  rows: CSVRow[];
  onConfirm: () => void;
  onCancel: () => void;
  uploading: boolean;
  progress: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-background border border-border rounded-xl shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-base font-semibold">CSV Preview — {rows.length} contacts</h2>
          {!uploading && (
            <button onClick={onCancel} className="text-muted-foreground hover:text-foreground text-xl leading-none">&times;</button>
          )}
        </div>
        <div className="overflow-auto flex-1 px-5 py-3">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-muted/60">
              <tr>
                {CSV_COLUMNS.map((c) => (
                  <th key={c} className="px-2 py-1.5 text-left font-medium text-muted-foreground border border-border whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="even:bg-muted/20">
                  {CSV_COLUMNS.map((c) => (
                    <td key={c} className="px-2 py-1 border border-border max-w-[120px] truncate">
                      {(row as Record<string, string>)[c] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-4 border-t border-border flex items-center justify-between gap-3">
          {uploading ? (
            <div className="flex items-center gap-3 flex-1">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <div className="flex-1 bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">{progress}%</span>
            </div>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
              <Button size="sm" onClick={onConfirm}>
                Import {rows.length} Contacts
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Download CSV ───────────────────────────────────────────────────────────────

function downloadCSV(contacts: CRMContact[]) {
  const headers = ["Name", "Email", "Phone", "Mobile", "Job Title", "Company", "Industry", "Source", "Status", "Tags", "Created"];
  const rows = contacts.map((c) => [
    `${c.first_name} ${c.last_name ?? ""}`.trim(),
    c.email ?? "",
    c.phone ?? "",
    c.mobile ?? "",
    c.job_title ?? "",
    c.account_name ?? "",
    c.industry ?? "",
    c.source ?? "",
    c.status ?? "",
    (c.tags ?? []).join("; "),
    c.created_at ? new Date(c.created_at).toLocaleDateString("en-IN") : "",
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `contacts-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Print styles (injected once) ──────────────────────────────────────────────

const PRINT_STYLE_ID = "contacts-print-styles";

function ensurePrintStyles() {
  if (document.getElementById(PRINT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = PRINT_STYLE_ID;
  style.textContent = `
    @media print {
      body > *:not(#contacts-print-root) { display: none !important; }
      #contacts-print-root {
        display: block !important;
        position: fixed; inset: 0; background: white; z-index: 9999;
        padding: 24px; font-family: sans-serif; font-size: 11px;
      }
      #contacts-print-root h2 { font-size: 16px; margin-bottom: 12px; }
      #contacts-print-root table { width: 100%; border-collapse: collapse; }
      #contacts-print-root th, #contacts-print-root td {
        border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left;
      }
      #contacts-print-root th { background: #f8fafc; font-weight: 600; }
      #contacts-print-root tr:nth-child(even) td { background: #f8fafc; }
    }
  `;
  document.head.appendChild(style);
}

function printContacts(contacts: CRMContact[]) {
  ensurePrintStyles();

  let existing = document.getElementById("contacts-print-root");
  if (existing) existing.remove();

  const root = document.createElement("div");
  root.id = "contacts-print-root";
  root.style.display = "none";

  const rows = contacts
    .map(
      (c) => `<tr>
        <td>${c.first_name} ${c.last_name ?? ""}</td>
        <td>${c.email ?? ""}</td>
        <td>${c.phone ?? ""}</td>
        <td>${c.mobile ?? ""}</td>
        <td>${c.job_title ?? ""}</td>
        <td>${c.account_name ?? ""}</td>
        <td>${c.industry ?? ""}</td>
        <td>${c.source ?? ""}</td>
        <td>${c.status ?? ""}</td>
        <td>${(c.tags ?? []).join(", ")}</td>
        <td>${c.created_at ? new Date(c.created_at).toLocaleDateString("en-IN") : ""}</td>
      </tr>`,
    )
    .join("");

  root.innerHTML = `
    <h2>Contacts — ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}</h2>
    <table>
      <thead>
        <tr>
          <th>Name</th><th>Email</th><th>Phone</th><th>Mobile</th>
          <th>Job Title</th><th>Company</th><th>Industry</th>
          <th>Source</th><th>Status</th><th>Tags</th><th>Created</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  document.body.appendChild(root);
  window.print();
  setTimeout(() => root.remove(), 1000);
}

// ── Kanban View ───────────────────────────────────────────────────────────────

function KanbanView({
  contacts,
  onEdit,
  onDelete,
}: {
  contacts: CRMContact[];
  onEdit: (c: CRMContact) => void;
  onDelete: (c: CRMContact) => void;
}) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {KANBAN_STATUSES.map((status) => {
        const cols = contacts.filter((c) => c.status === status);
        const headerCls = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-600 border-slate-200";
        return (
          <div key={status} className="flex-shrink-0 w-64">
            <div className={`flex items-center justify-between px-3 py-2 rounded-t-lg border ${headerCls} mb-0`}>
              <span className="text-xs font-semibold uppercase tracking-wide">{status}</span>
              <span className="text-xs font-bold opacity-70">{cols.length}</span>
            </div>
            <div className="bg-muted/30 border border-t-0 border-border rounded-b-lg min-h-[120px] p-2 space-y-2">
              {cols.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No contacts</p>
              )}
              {cols.map((c) => (
                <div
                  key={c.id}
                  className="bg-background border border-border rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow cursor-default"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary flex-shrink-0">
                      {c.first_name?.[0]?.toUpperCase()}{c.last_name?.[0]?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{c.first_name} {c.last_name ?? ""}</p>
                      {c.account_name && (
                        <p className="text-[10px] text-muted-foreground truncate">{c.account_name}</p>
                      )}
                    </div>
                  </div>
                  {c.email && (
                    <p className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                      <Mail className="w-2.5 h-2.5 flex-shrink-0" />{c.email}
                    </p>
                  )}
                  <div className="flex items-center gap-1 mt-2">
                    <button
                      onClick={() => onEdit(c)}
                      className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                    >
                      <Edit2 className="w-2.5 h-2.5" /> Edit
                    </button>
                    <span className="text-muted-foreground text-[10px]">·</span>
                    <button
                      onClick={() => onDelete(c)}
                      className="text-[10px] text-red-500 hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 className="w-2.5 h-2.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function SuperAdminOutlets() {
  const [contacts,    setContacts]    = useState<CRMContact[]>([]);
  const [total,       setTotal]       = useState(0);
  const [page,        setPage]        = useState(1);
  const [search,      setSearch]      = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading,     setLoading]     = useState(true);

  const [expandedId,  setExpandedId]  = useState<number | null>(null);
  const [sheetOpen,   setSheetOpen]   = useState(false);
  const [editContact, setEditContact] = useState<CRMContact | null>(null);

  const [deleting,    setDeleting]    = useState<number | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");

  // Download dropdown
  const [downloadOpen, setDownloadOpen] = useState(false);

  // CSV upload
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [csvRows, setCsvRows] = useState<CSVRow[]>([]);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvProgress, setCsvProgress] = useState(0);

  // Debounced search ref
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const { contacts: rows, total: count } = await getContacts(
        page, PAGE_SIZE, debouncedSearch, statusFilter,
      );
      setContacts(rows);
      setTotal(count);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter]);

  useEffect(() => { fetchContacts(); }, [fetchContacts]);

  // Reset page when filter changes
  useEffect(() => { setPage(1); }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const openAdd = () => { setEditContact(null); setSheetOpen(true); };
  const openEdit = (c: CRMContact) => { setEditContact(c); setSheetOpen(true); };

  const handleDelete = async (c: CRMContact) => {
    if (!c.id) return;
    const confirmed = window.confirm(
      `Delete "${c.first_name} ${c.last_name ?? ""}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeleting(c.id);
    try {
      await deleteContact(c.id, `${c.first_name} ${c.last_name ?? ""}`.trim());
      setExpandedId(null);
      await fetchContacts();
    } finally {
      setDeleting(null);
    }
  };

  const handleRowClick = (id: number) =>
    setExpandedId((prev) => (prev === id ? null : id));

  const handlePrint = () => printContacts(contacts);

  // CSV file selected
  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const rows = parseCSV(text);
      setCsvRows(rows);
      setCsvModalOpen(true);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleCSVImport = async () => {
    setCsvUploading(true);
    setCsvProgress(0);
    const total = csvRows.length;
    for (let i = 0; i < total; i++) {
      const row = csvRows[i];
      try {
        await createContact({
          first_name: row.first_name ?? "",
          last_name:  row.last_name  ?? "",
          email:      row.email      ?? "",
          phone:      row.phone      ?? "",
          mobile:     row.mobile     ?? "",
          job_title:  row.job_title  ?? "",
          account_id: null,
          industry:   row.industry   ?? "",
          source:     row.source     ?? "",
          tags:       row.tags ? row.tags.split(";").map((t) => t.trim()).filter(Boolean) : [],
          status:     (row.status as ContactStatus) ?? "New",
          notes:      row.notes      ?? "",
        });
      } catch (_) {
        // continue on error
      }
      setCsvProgress(Math.round(((i + 1) / total) * 100));
    }
    setCsvUploading(false);
    setCsvModalOpen(false);
    setCsvRows([]);
    await fetchContacts();
  };

  return (
    <div className="p-6 space-y-4">
      {/* Hidden CSV input */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={handleCSVFileChange}
      />

      {/* CSV Upload Modal */}
      {csvModalOpen && (
        <CSVUploadModal
          rows={csvRows}
          onConfirm={handleCSVImport}
          onCancel={() => { if (!csvUploading) { setCsvModalOpen(false); setCsvRows([]); } }}
          uploading={csvUploading}
          progress={csvProgress}
        />
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Contacts</h1>
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading…" : `${total} contact${total !== 1 ? "s" : ""} total`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center border border-border rounded-md overflow-hidden">
            <button
              onClick={() => setViewMode("table")}
              className={`px-2 py-1.5 text-xs flex items-center gap-1 transition-colors ${
                viewMode === "table"
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted/60"
              }`}
              title="Table view"
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`px-2 py-1.5 text-xs flex items-center gap-1 transition-colors border-l border-border ${
                viewMode === "kanban"
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted/60"
              }`}
              title="Kanban view"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Download dropdown */}
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setDownloadOpen((v) => !v)}
              disabled={loading || contacts.length === 0}
            >
              <Download className="w-3.5 h-3.5" /> Download <ChevronDown className="w-3 h-3 ml-0.5" />
            </Button>
            {downloadOpen && (
              <div className="absolute right-0 top-full mt-1 z-20 bg-background border border-border rounded-lg shadow-lg py-1 min-w-[150px]">
                <button
                  className="w-full text-left px-3 py-2 text-xs hover:bg-muted/60 flex items-center gap-2"
                  onClick={() => { downloadCSV(contacts); setDownloadOpen(false); }}
                >
                  <FileText className="w-3.5 h-3.5" /> Download CSV
                </button>
                <button
                  className="w-full text-left px-3 py-2 text-xs hover:bg-muted/60 flex items-center gap-2"
                  onClick={() => { handlePrint(); setDownloadOpen(false); }}
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
              </div>
            )}
          </div>

          {/* CSV Upload */}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => csvInputRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </Button>

          <Button size="sm" className="gap-1.5 text-xs" onClick={openAdd}>
            <Plus className="w-3.5 h-3.5" /> Add Contact
          </Button>
        </div>
      </div>

      {/* ── Search + Filter ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 w-64 text-sm"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger size="sm" className="w-40 text-sm">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            {ALL_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Kanban View ── */}
      {viewMode === "kanban" && !loading && (
        <KanbanView
          contacts={contacts}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
      )}

      {/* ── Table Card ── */}
      {viewMode === "table" && (
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm">Loading contacts…</span>
              </div>
            ) : contacts.length === 0 ? (
              <div className="text-center py-20 space-y-2">
                <User className="w-10 h-10 text-muted-foreground/40 mx-auto" />
                <p className="text-sm text-muted-foreground font-medium">No contacts found</p>
                <p className="text-xs text-muted-foreground">
                  {search || statusFilter !== "All"
                    ? "Try adjusting your search or filter."
                    : "Add your first contact to get started."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border">
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Job Title</th>
                      <th className="px-4 py-3 font-medium">Company</th>
                      <th className="px-4 py-3 font-medium">Email</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Tags</th>
                      <th className="px-4 py-3 font-medium w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {contacts.map((c) => {
                      const isExpanded = expandedId === c.id;
                      const isBeingDeleted = deleting === c.id;

                      return (
                        <>
                          <tr
                            key={`row-${c.id}`}
                            onClick={() => handleRowClick(c.id!)}
                            className={`border-b border-border cursor-pointer transition-colors
                              ${isExpanded ? "bg-muted/40" : "hover:bg-muted/20"}
                              ${isBeingDeleted ? "opacity-50 pointer-events-none" : ""}
                            `}
                          >
                            {/* Name */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                                  {c.first_name?.[0]?.toUpperCase()}
                                  {c.last_name?.[0]?.toUpperCase()}
                                </div>
                                <span className="font-medium">
                                  {c.first_name} {c.last_name ?? ""}
                                </span>
                              </div>
                            </td>

                            {/* Job Title */}
                            <td className="px-4 py-3 text-muted-foreground text-xs">
                              {c.job_title ?? "—"}
                            </td>

                            {/* Company */}
                            <td className="px-4 py-3 text-xs text-primary">
                              {c.account_name || "—"}
                            </td>

                            {/* Email */}
                            <td className="px-4 py-3">
                              {c.email ? (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Mail className="w-3 h-3 flex-shrink-0" />
                                  <span className="truncate max-w-[150px]">{c.email}</span>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </td>

                            {/* Phone */}
                            <td className="px-4 py-3">
                              {c.phone ? (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Phone className="w-3 h-3 flex-shrink-0" />
                                  {c.phone}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </td>

                            {/* Status */}
                            <td className="px-4 py-3">
                              <StatusBadge status={c.status} />
                            </td>

                            {/* Tags */}
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {(c.tags ?? []).slice(0, 2).map((t) => (
                                  <span
                                    key={t}
                                    className="flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] border border-slate-200"
                                  >
                                    <Tag className="w-2.5 h-2.5" />{t}
                                  </span>
                                ))}
                                {(c.tags ?? []).length > 2 && (
                                  <span className="text-[10px] text-muted-foreground">
                                    +{(c.tags ?? []).length - 2}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Expand chevron */}
                            <td className="px-4 py-3 text-muted-foreground">
                              {isExpanded
                                ? <ChevronUp className="w-4 h-4" />
                                : <ChevronDown className="w-4 h-4" />
                              }
                            </td>
                          </tr>

                          {/* Expanded detail row */}
                          {isExpanded && (
                            <tr key={`expanded-${c.id}`}>
                              <td colSpan={8} className="p-0">
                                <ContactDetailPanel
                                  contact={c}
                                  onEdit={() => openEdit(c)}
                                  onDelete={() => handleDelete(c)}
                                />
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* ── Pagination ── */}
            {!loading && total > PAGE_SIZE && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Previous
                  </Button>
                  <span className="text-xs text-muted-foreground px-1">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Kanban loading state */}
      {viewMode === "kanban" && loading && (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading contacts…</span>
        </div>
      )}

      {/* ── Add / Edit Sheet ── */}
      <ContactFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        initial={editContact}
        onSaved={fetchContacts}
      />
    </div>
  );
}
