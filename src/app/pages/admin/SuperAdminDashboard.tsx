import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, LabelList,
} from "recharts";
import { TrendingUp, TrendingDown, Users, Briefcase, DollarSign, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";

// ── Mock Data ──────────────────────────────────────────────────────────────────

const KPI_CARDS = [
  { label: "Revenue Won",    value: "₹64,100", sub: "+12% from last month", icon: TrendingUp,   color: "text-green-500",  bg: "bg-green-500/10"  },
  { label: "Revenue Lost",   value: "₹36,000", sub: "-5% from last month",  icon: TrendingDown, color: "text-red-500",    bg: "bg-red-500/10"    },
  { label: "Total Contacts", value: "142",      sub: "+8 this week",         icon: Users,        color: "text-blue-500",   bg: "bg-blue-500/10"   },
  { label: "Open Deals",     value: "32",       sub: "₹74,100 pipeline",     icon: Briefcase,    color: "text-amber-500",  bg: "bg-amber-500/10"  },
  { label: "Win Rate",       value: "70%",      sub: "vs 62% last quarter",  icon: Target,       color: "text-purple-500", bg: "bg-purple-500/10" },
  { label: "Avg Deal Value", value: "₹5,200",  sub: "Across 32 open deals", icon: DollarSign,   color: "text-teal-500",   bg: "bg-teal-500/10"   },
];

const WIN_LOSS_DATA = [
  { stage: "Won",  percentage: 70, fill: "#22c55e" },
  { stage: "Lost", percentage: 30, fill: "#ef4444" },
];

const DEAL_STAGE_DATA = [
  { name: "New",           value: 23600, fill: "#3b82f6" },
  { name: "Qualification", value: 5000,  fill: "#ec4899" },
  { name: "Discovery",     value: 31000, fill: "#a855f7" },
  { name: "Demo",          value: 11300, fill: "#f97316" },
  { name: "Negotiation",   value: 3320,  fill: "#22c55e" },
];

const CONTACTS_BY_OWNER = [
  { owner: "Ezra",    contacts: 5 },
  { owner: "Sushant", contacts: 4 },
  { owner: "John",    contacts: 3 },
  { owner: "Kelly",   contacts: 3 },
];

const REVENUE_BY_SOURCE = [
  { name: "Organic",  value: 32000, color: "#f97316" },
  { name: "Website",  value: 14000, color: "#3b82f6" },
  { name: "Email",    value: 12000, color: "#22c55e" },
  { name: "Referral", value: 6100,  color: "#a855f7" },
];

const FORECASTED = [
  { stage: "New",           value: 19200 },
  { stage: "Qualification", value: 12600 },
  { stage: "Discovery",     value: 14000 },
  { stage: "Demo",          value: 0     },
  { stage: "Negotiation",   value: 25600 },
  { stage: "Won",           value: 64100 },
];

const REVENUE_TREND = [
  { month: "Sep", revenue: 42000 },
  { month: "Oct", revenue: 55000 },
  { month: "Nov", revenue: 48000 },
  { month: "Dec", revenue: 61000 },
  { month: "Jan", revenue: 57000 },
  { month: "Feb", revenue: 64100 },
];

const TASKS_BY_OWNER = [
  { owner: "Ezra",    tasks: 4 },
  { owner: "Sushant", tasks: 3 },
  { owner: "John",    tasks: 2 },
  { owner: "Kelly",   tasks: 2 },
];

const RECENT_DEALS = [
  { name: "Widgetz.io",   stage: "New",          value: "₹5,600", close: "May 2026", color: "bg-blue-100 text-blue-700"    },
  { name: "Acme Inc",     stage: "Qualification", value: "₹100",   close: "Mar 2026", color: "bg-purple-100 text-purple-700" },
  { name: "Pivotal Tech", stage: "Discovery",     value: "₹3,500", close: "Apr 2026", color: "bg-pink-100 text-pink-700"    },
  { name: "Techcave",     stage: "Negotiation",   value: "₹3,200", close: "Mar 2026", color: "bg-amber-100 text-amber-700"  },
  { name: "E Corp",       stage: "New",           value: "₹4,000", close: "Apr 2026", color: "bg-blue-100 text-blue-700"    },
];

const fmt = (v: number) => (v >= 1000 ? `₹${(v / 1000).toFixed(0)}K` : `₹${v}`);

// ── Component ──────────────────────────────────────────────────────────────────

export function SuperAdminDashboard() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Sales Dashboard</h1>
        <Badge variant="outline" className="text-xs">Last 30 days</Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {KPI_CARDS.map(card => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className={`w-8 h-8 rounded-lg ${card.bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-4 h-4 ${card.color}`} />
                </div>
                <p className="text-2xl font-bold">{card.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{card.label}</p>
                <p className="text-[11px] text-muted-foreground mt-1 leading-tight">{card.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Deal Win / Loss Percentage</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={WIN_LOSS_DATA} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="stage" tick={{ fontSize: 12 }} width={36} />
                <Tooltip formatter={(v: number) => `${v}%`} />
                <Bar dataKey="percentage" radius={[0, 4, 4, 0]}>
                  {WIN_LOSS_DATA.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                  <LabelList dataKey="percentage" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 12, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Open Deal Value by Stage</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={DEAL_STAGE_DATA}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {DEAL_STAGE_DATA.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Contacts by Sales Owner</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={CONTACTS_BY_OWNER}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="owner" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="contacts" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="contacts" position="top" style={{ fontSize: 11, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Revenue by Source</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <ResponsiveContainer width="55%" height={200}>
              <PieChart>
                <Pie data={REVENUE_BY_SOURCE} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                  {REVENUE_BY_SOURCE.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {REVENUE_BY_SOURCE.map(s => (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                    <span className="text-muted-foreground">{s.name}</span>
                  </div>
                  <span className="font-semibold">{fmt(s.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Revenue Trend (6 months)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={REVENUE_TREND}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4, fill: "#3b82f6" }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Forecasted Revenue by Deal Stage</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={FORECASTED}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Bar dataKey="value" fill="#a855f7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 4 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Recent Deals</CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Deal</th>
                  <th className="pb-2 font-medium">Stage</th>
                  <th className="pb-2 font-medium">Value</th>
                  <th className="pb-2 font-medium">Close Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {RECENT_DEALS.map(d => (
                  <tr key={d.name} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2.5 font-medium">{d.name}</td>
                    <td className="py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${d.color}`}>{d.stage}</span>
                    </td>
                    <td className="py-2.5 font-semibold">{d.value}</td>
                    <td className="py-2.5 text-muted-foreground text-xs">{d.close}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Tasks by Owner</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={TASKS_BY_OWNER}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="owner" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="tasks" fill="#f97316" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="tasks" position="top" style={{ fontSize: 11, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
