// SuperAdminAnalytics — CRM Analytics & Reports

import { useState, useEffect } from "react";
import {
  BarChart3, Star, Clock, Users, Lock, Share2,
  Search, Plus, Trash2, Download, FileText, Printer,
  TrendingUp, DollarSign, CheckCircle, XCircle,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input }  from "../../components/ui/input";
import { Badge }  from "../../components/ui/badge";
import { crmSupabase } from "../../../lib/supabaseCRM";

// ── Types ──────────────────────────────────────────────────────────────────────

type ReportType = "Curated" | "Custom" | "Shared";
type MainTab    = "analytics" | "monthly" | "reports";

type Report = {
  id: number;
  name: string;
  description: string;
  type: ReportType;
  created_by: string;
  created_date: string;
  last_modified_by: string;
  last_modified_date: string;
  favorite: boolean;
};

interface MonthlyKPIs {
  total_contacts:    number;
  total_accounts:    number;
  total_deals:       number;
  won_deals:         number;
  lost_deals:        number;
  pipeline_value:    number;
  won_value:         number;
  conversion_rate:   number;
}

// ── Mock Reports Data ──────────────────────────────────────────────────────────

const INITIAL_REPORTS: Report[] = [
  { id: 1,  name: "Ecommerce Marketing Journey Report", description: "Full funnel marketing analysis",                   type: "Curated", created_by: "System",  created_date: "08/14/2024", last_modified_by: "--",       last_modified_date: "08/14/2024", favorite: false },
  { id: 2,  name: "Sales Essentials Dashboard",         description: "Report on deals, contacts, and sales activities", type: "Curated", created_by: "System",  created_date: "03/26/2024", last_modified_by: "--",       last_modified_date: "04/03/2024", favorite: true  },
  { id: 3,  name: "Product Dashboard",                  description: "Product performance and revenue tracking",         type: "Curated", created_by: "System",  created_date: "12/01/2021", last_modified_by: "--",       last_modified_date: "02/15/2022", favorite: false },
  { id: 4,  name: "Sales Dashboard",                    description: "Core sales metrics and KPIs",                     type: "Curated", created_by: "System",  created_date: "08/14/2020", last_modified_by: "CRM Team", last_modified_date: "05/08/2021", favorite: true  },
  { id: 5,  name: "Team Activity Report",               description: "Track team tasks, calls, and emails",             type: "Curated", created_by: "System",  created_date: "08/14/2020", last_modified_by: "CRM Team", last_modified_date: "04/28/2021", favorite: false },
  { id: 6,  name: "Sales Trends",                       description: "Monthly and quarterly sales trends",              type: "Curated", created_by: "System",  created_date: "08/14/2020", last_modified_by: "CRM Team", last_modified_date: "04/28/2021", favorite: false },
  { id: 7,  name: "Q1 2026 Pipeline Review",            description: "Custom pipeline analysis for Q1",                 type: "Custom",  created_by: "Dhanush", created_date: "01/05/2026", last_modified_by: "Dhanush", last_modified_date: "03/01/2026",  favorite: true  },
  { id: 8,  name: "High-Value Contacts Report",         description: "Contacts tagged High-Value or Enterprise",        type: "Custom",  created_by: "Sushant", created_date: "02/10/2026", last_modified_by: "Sushant", last_modified_date: "02/28/2026",  favorite: false },
  { id: 9,  name: "Deal Conversion Funnel",             description: "Conversion rates across deal stages",             type: "Shared",  created_by: "John",    created_date: "02/20/2026", last_modified_by: "John",    last_modified_date: "03/05/2026",  favorite: false },
  { id: 10, name: "Revenue by Source",                  description: "Revenue breakdown by lead source",                type: "Shared",  created_by: "Kelly",   created_date: "03/01/2026", last_modified_by: "Kelly",   last_modified_date: "03/10/2026",  favorite: true  },
];

const TYPE_STYLES: Record<ReportType, string> = {
  Curated: "bg-blue-100 text-blue-700 border-blue-200",
  Custom:  "bg-green-100 text-green-700 border-green-200",
  Shared:  "bg-amber-100 text-amber-700 border-amber-200",
};

const SIDEBAR_ITEMS = [
  { icon: BarChart3, label: "Analytics",        tab: "analytics" as MainTab },
  { icon: FileText,  label: "Monthly Report",   tab: "monthly"   as MainTab },
  { icon: Clock,     label: "Reports",           tab: "reports"   as MainTab },
];

const REPORTS_NAV = [
  { icon: Clock,     label: "Recent"          },
  { icon: Star,      label: "Favorites"        },
  { icon: BarChart3, label: "All reports"      },
  { icon: Users,     label: "My reports"       },
  { icon: BarChart3, label: "Curated reports"  },
  { icon: Lock,      label: "Private reports"  },
  { icon: Share2,    label: "Shared reports"   },
];

const SORT_OPTIONS = ["Last modified date", "Created date", "Name"];

// ── Monthly Report period helpers ─────────────────────────────────────────────
function getReportPeriod() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end   = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const fmt   = (d: Date) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

const COMPANY_NAME = "Treva CRM";

// ── Component ─────────────────────────────────────────────────────────────────

export function SuperAdminAnalytics() {
  const [activeTab,   setActiveTab]   = useState<MainTab>("analytics");
  const [reports,     setReports]     = useState<Report[]>(INITIAL_REPORTS);
  const [search,      setSearch]      = useState("");
  const [category,    setCategory]    = useState("All reports");
  const [sortBy,      setSortBy]      = useState(SORT_OPTIONS[0]);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName,     setNewName]     = useState("");
  const [newDesc,     setNewDesc]     = useState("");

  // Monthly KPIs
  const [kpis,        setKpis]        = useState<MonthlyKPIs | null>(null);
  const [kpiLoading,  setKpiLoading]  = useState(false);
  const [kpiError,    setKpiError]    = useState<string | null>(null);

  // Load KPIs when Monthly Report tab becomes active
  useEffect(() => {
    if (activeTab !== "monthly" || kpis !== null) return;
    (async () => {
      setKpiLoading(true);
      setKpiError(null);
      try {
        const [
          { count: totalContacts },
          { count: totalAccounts },
          { count: totalDeals },
          wonResult,
          lostResult,
          pipelineResult,
          wonValueResult,
        ] = await Promise.all([
          crmSupabase.from("crm_contacts").select("*", { count: "exact", head: true }),
          crmSupabase.from("crm_accounts").select("*", { count: "exact", head: true }),
          crmSupabase.from("crm_deals").select("*", { count: "exact", head: true }),
          crmSupabase.from("crm_deals").select("*", { count: "exact", head: true }).eq("stage", "Won"),
          crmSupabase.from("crm_deals").select("*", { count: "exact", head: true }).eq("stage", "Lost"),
          crmSupabase.from("crm_deals").select("value").not("stage", "eq", "Won").not("stage", "eq", "Lost"),
          crmSupabase.from("crm_deals").select("value").eq("stage", "Won"),
        ]);

        const won  = wonResult.count  ?? 0;
        const lost = lostResult.count ?? 0;
        const total = totalDeals ?? 0;

        const pipelineValue = (pipelineResult.data ?? [])
          .reduce((sum: number, d: { value?: number }) => sum + (d.value ?? 0), 0);
        const wonValue = (wonValueResult.data ?? [])
          .reduce((sum: number, d: { value?: number }) => sum + (d.value ?? 0), 0);

        const convRate = total > 0 ? Math.round((won / total) * 100) : 0;

        setKpis({
          total_contacts:  totalContacts  ?? 0,
          total_accounts:  totalAccounts  ?? 0,
          total_deals:     total,
          won_deals:       won,
          lost_deals:      lost,
          pipeline_value:  pipelineValue,
          won_value:       wonValue,
          conversion_rate: convRate,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setKpiError("Failed to load KPIs: " + msg);
      } finally {
        setKpiLoading(false);
      }
    })();
  }, [activeTab, kpis]);

  const handlePrint = () => window.print();

  // ── Reports tab helpers ──────────────────────────────────────────────────────
  const filtered = reports.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    const matchCat =
      category === "All reports"     ? true :
      category === "Favorites"       ? r.favorite :
      category === "My reports"      ? r.created_by === "Dhanush" :
      category === "Curated reports" ? r.type === "Curated" :
      category === "Private reports" ? r.type === "Custom" :
      category === "Shared reports"  ? r.type === "Shared" :
      true;
    return matchSearch && matchCat;
  });

  const toggleFav = (id: number) =>
    setReports(rs => rs.map(r => r.id === id ? { ...r, favorite: !r.favorite } : r));

  const deleteReport = (id: number) =>
    setReports(rs => rs.filter(r => r.id !== id));

  const createReport = () => {
    const newId = Math.max(...reports.map(r => r.id)) + 1;
    setReports(rs => [{
      id: newId, name: newName, description: newDesc,
      type: "Custom", created_by: "Dhanush",
      created_date:       new Date().toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }),
      last_modified_by:   "Dhanush",
      last_modified_date: new Date().toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }),
      favorite: false,
    }, ...rs]);
    setNewName(""); setNewDesc(""); setShowNewForm(false);
  };

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

  // ── KPI card data ─────────────────────────────────────────────────────────
  const kpiRows = kpis ? [
    { label: "Total Contacts",    value: kpis.total_contacts.toLocaleString(),    icon: Users,        color: "text-blue-600",   bg: "bg-blue-50"   },
    { label: "Total Accounts",    value: kpis.total_accounts.toLocaleString(),    icon: Share2,       color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Total Deals",       value: kpis.total_deals.toLocaleString(),       icon: BarChart3,    color: "text-slate-600",  bg: "bg-slate-50"  },
    { label: "Won Deals",         value: kpis.won_deals.toLocaleString(),         icon: CheckCircle,  color: "text-green-600",  bg: "bg-green-50"  },
    { label: "Lost Deals",        value: kpis.lost_deals.toLocaleString(),        icon: XCircle,      color: "text-red-600",    bg: "bg-red-50"    },
    { label: "Pipeline Value",    value: fmtCurrency(kpis.pipeline_value),        icon: TrendingUp,   color: "text-amber-600",  bg: "bg-amber-50"  },
    { label: "Won Value",         value: fmtCurrency(kpis.won_value),             icon: DollarSign,   color: "text-emerald-600",bg: "bg-emerald-50"},
    { label: "Conversion Rate",   value: `${kpis.conversion_rate}%`,              icon: TrendingUp,   color: "text-indigo-600", bg: "bg-indigo-50" },
  ] : [];

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-52 border-r border-border bg-muted/20 flex flex-col flex-shrink-0">
        <div className="px-3 py-3 border-b border-border">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Analytics</p>
        </div>
        <nav className="flex-1 py-2">
          {SIDEBAR_ITEMS.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => setActiveTab(item.tab)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors
                  ${activeTab === item.tab
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"}`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            );
          })}
          <div className="mt-3 border-t border-border pt-2">
            <button className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground hover:bg-muted/40">
              <Trash2 className="w-4 h-4" /> Trash
            </button>
          </div>
        </nav>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* ── Analytics tab (placeholder / existing heading) ── */}
        {activeTab === "analytics" && (
          <>
            <div className="px-6 py-4 border-b border-border">
              <h1 className="text-xl font-bold">Analytics</h1>
              <p className="text-sm text-muted-foreground">Overview of CRM performance metrics</p>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Contacts",      desc: "View contact analytics"     },
                  { label: "Accounts",      desc: "View account analytics"     },
                  { label: "Deals",         desc: "View pipeline analytics"    },
                  { label: "Conversations", desc: "View conversation analytics"},
                  { label: "Activities",    desc: "View team activity metrics" },
                  { label: "Revenue",       desc: "View revenue analytics"     },
                ].map(card => (
                  <div key={card.label} className="border border-border rounded-xl p-5 bg-background hover:shadow-sm transition-shadow cursor-pointer">
                    <BarChart3 className="w-6 h-6 text-primary mb-3" />
                    <p className="font-semibold text-sm">{card.label}</p>
                    <p className="text-xs text-muted-foreground mt-1">{card.desc}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-6 text-center">
                Use the <strong>Monthly Report</strong> tab for a detailed KPI summary with Supabase data.
              </p>
            </div>
          </>
        )}

        {/* ── Monthly Report tab ── */}
        {activeTab === "monthly" && (
          <>
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold">Monthly Report</h1>
                <p className="text-sm text-muted-foreground">{getReportPeriod()}</p>
              </div>
              <Button size="sm" className="gap-1.5 text-xs print:hidden" onClick={handlePrint}>
                <Printer className="w-3.5 h-3.5" /> Download Report PDF
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-6" id="monthly-report-print">

              {/* Report header */}
              <div className="max-w-4xl mx-auto">
                <div className="border border-border rounded-xl overflow-hidden bg-background">

                  {/* Header band */}
                  <div className="bg-primary px-8 py-6 text-white">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-widest opacity-80">CRM Performance Report</p>
                        <h2 className="text-2xl font-bold mt-1">{COMPANY_NAME}</h2>
                      </div>
                      <div className="text-right text-sm opacity-90 space-y-0.5">
                        <p><span className="opacity-70">Period:</span> {getReportPeriod()}</p>
                        <p><span className="opacity-70">Generated:</span> {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}</p>
                        <p><span className="opacity-70">Prepared by:</span> Super Admin</p>
                      </div>
                    </div>
                  </div>

                  {/* KPI content */}
                  <div className="p-8">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-5">
                      Key Performance Indicators
                    </h3>

                    {kpiLoading && (
                      <div className="flex items-center justify-center py-16 text-muted-foreground text-sm gap-2">
                        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        Loading KPIs from Supabase…
                      </div>
                    )}

                    {kpiError && (
                      <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
                        {kpiError}
                      </div>
                    )}

                    {kpis && !kpiLoading && (
                      <>
                        {/* KPI cards grid */}
                        <div className="grid grid-cols-4 gap-4 mb-8">
                          {kpiRows.map(row => {
                            const Icon = row.icon;
                            return (
                              <div key={row.label} className={`rounded-xl p-4 ${row.bg} border border-border`}>
                                <div className="flex items-center gap-2 mb-2">
                                  <Icon className={`w-4 h-4 ${row.color}`} />
                                  <p className="text-xs font-medium text-muted-foreground">{row.label}</p>
                                </div>
                                <p className={`text-xl font-bold ${row.color}`}>{row.value}</p>
                              </div>
                            );
                          })}
                        </div>

                        {/* KPI summary table */}
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                          Summary Table
                        </h3>
                        <div className="border border-border rounded-xl overflow-hidden">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/40 border-b border-border">
                              <tr className="text-left text-xs text-muted-foreground">
                                <th className="px-5 py-3 font-semibold">Metric</th>
                                <th className="px-5 py-3 font-semibold text-right">Value</th>
                                <th className="px-5 py-3 font-semibold">Notes</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {[
                                { metric: "Total Contacts",  value: kpis.total_contacts.toLocaleString(),  note: "All contacts in CRM" },
                                { metric: "Total Accounts",  value: kpis.total_accounts.toLocaleString(),  note: "All companies/accounts" },
                                { metric: "Total Deals",     value: kpis.total_deals.toLocaleString(),     note: "All deals across all stages" },
                                { metric: "Won Deals",       value: kpis.won_deals.toLocaleString(),       note: "Deals marked as Won" },
                                { metric: "Lost Deals",      value: kpis.lost_deals.toLocaleString(),      note: "Deals marked as Lost" },
                                { metric: "Pipeline Value",  value: fmtCurrency(kpis.pipeline_value),      note: "Active (non-Won/Lost) deal value" },
                                { metric: "Won Value",       value: fmtCurrency(kpis.won_value),           note: "Total revenue from Won deals" },
                                { metric: "Conversion Rate", value: `${kpis.conversion_rate}%`,            note: "Won Deals / Total Deals" },
                              ].map((row, i) => (
                                <tr key={row.metric} className={i % 2 === 0 ? "bg-background" : "bg-muted/10"}>
                                  <td className="px-5 py-3 font-medium text-foreground">{row.metric}</td>
                                  <td className="px-5 py-3 text-right font-semibold text-primary">{row.value}</td>
                                  <td className="px-5 py-3 text-xs text-muted-foreground">{row.note}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Footer */}
                        <div className="mt-6 pt-5 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                          <span>{COMPANY_NAME} — Confidential</span>
                          <span>Generated on {new Date().toLocaleString("en-IN")}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ── Reports tab ── */}
        {activeTab === "reports" && (
          <>
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold">Reports</h1>
                <p className="text-sm text-muted-foreground">{filtered.length} reports</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search reports…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-8 h-8 w-48 text-xs"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-3 text-xs"
                >
                  {SORT_OPTIONS.map(o => <option key={o} value={o}>Sort: {o}</option>)}
                </select>
                {/* Category filter (sub-nav) */}
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-3 text-xs"
                >
                  {REPORTS_NAV.map(n => <option key={n.label} value={n.label}>{n.label}</option>)}
                </select>
                <Button size="sm" className="gap-1.5 text-xs" onClick={() => setShowNewForm(true)}>
                  <Plus className="w-3.5 h-3.5" /> New Report
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <p className="text-sm font-medium mb-4">{category}</p>
              <div className="border border-border rounded-xl overflow-hidden bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border">
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="px-4 py-3 font-medium w-10"></th>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Created by</th>
                      <th className="px-4 py-3 font-medium">Created date</th>
                      <th className="px-4 py-3 font-medium">Last Modified by</th>
                      <th className="px-4 py-3 font-medium">Last Modified date</th>
                      <th className="px-4 py-3 font-medium w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map(r => (
                      <tr key={r.id} className="hover:bg-muted/20 transition-colors group">
                        <td className="px-4 py-3">
                          <button onClick={() => toggleFav(r.id)}>
                            <Star
                              className={`w-4 h-4 transition-colors ${r.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40 hover:text-amber-400"}`}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-sm text-primary hover:underline cursor-pointer">{r.name}</p>
                            {r.description && <p className="text-xs text-muted-foreground mt-0.5">{r.description}</p>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={`text-[10px] border ${TYPE_STYLES[r.type]}`}>{r.type}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{r.created_by}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{r.created_date}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{r.last_modified_by}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{r.last_modified_date}</td>
                        <td className="px-4 py-3">
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                            <button className="p-1 hover:bg-muted rounded" title="Export">
                              <Download className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                            <button onClick={() => deleteReport(r.id)} className="p-1 hover:bg-red-50 rounded" title="Delete">
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filtered.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground text-sm">No reports found.</div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* New Report Modal */}
      {showNewForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold">New Report</h2>
              <button onClick={() => setShowNewForm(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Report Name</label>
                <Input className="h-8 text-sm" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Enter report name…" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <Input className="h-8 text-sm" value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Optional description…" />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowNewForm(false)}>Cancel</Button>
              <Button size="sm" onClick={createReport} disabled={!newName.trim()}>Create Report</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
