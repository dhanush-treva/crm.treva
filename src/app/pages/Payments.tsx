import { useState, useEffect, useCallback } from "react";
import {
  CreditCard, Smartphone, Banknote, TrendingUp, ArrowDownRight, ArrowUpRight,
  RefreshCw, AlertCircle, Plus, Tag, Wallet, Receipt, FileText,
  Search, CheckCircle, Clock, XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useOutlet } from "../context/OutletContext";
import { useStaff } from "../context/StaffContext";

interface Payment {
  id: number;
  visit_id: number | null;
  order_id: number | null;
  amount: number;
  payment_mode: string;
  reference_number: string | null;
  status: "completed" | "refunded" | "failed";
  split_type: string | null;
  split_number: number | null;
  cash_session_id: number | null;
  created_at: string;
  processed_by_name?: string;
}

interface Expense {
  id: number;
  category: string;
  description: string;
  amount: number;
  paid_to: string | null;
  payment_mode: string;
  expense_date: string;
  recorded_by: number | null;
  receipt_url: string | null;
  created_at: string;
  recorded_by_name?: string;
}

interface CashSession {
  id: number;
  opening_balance: number;
  closing_balance: number | null;
  cash_drops_total: number;
  expected_cash: number | null;
  variance: number | null;
  status: "open" | "closed";
  opened_at: string;
  closed_at: string | null;
  opened_by_name?: string;
  closed_by_name?: string;
}

const EXPENSE_CATEGORIES = [
  "Raw Material","Utilities","Staff","Maintenance","Packaging","Marketing","Cleaning","Other",
];

const CATEGORY_COLORS: Record<string,string> = {
  "Raw Material":"bg-orange-100 text-orange-700","Utilities":"bg-blue-100 text-blue-700",
  "Staff":"bg-purple-100 text-purple-700","Maintenance":"bg-red-100 text-red-700",
  "Packaging":"bg-green-100 text-green-700","Marketing":"bg-pink-100 text-pink-700",
  "Cleaning":"bg-cyan-100 text-cyan-700","Other":"bg-gray-100 text-gray-700",
};

const MODE_COLORS: Record<string,string> = {
  CASH:"bg-amber-100 text-amber-700",UPI:"bg-blue-100 text-blue-700",
  CARD:"bg-purple-100 text-purple-700",BANK_TRANSFER:"bg-green-100 text-green-700",
  ONLINE:"bg-cyan-100 text-cyan-700",WALLET:"bg-indigo-100 text-indigo-700",OTHER:"bg-gray-100 text-gray-700",
};

const MODE_CHART_COLORS: Record<string,string> = {
  CASH:"#f59e0b",UPI:"#3b82f6",CARD:"#8b5cf6",
  BANK_TRANSFER:"#10b981",ONLINE:"#06b6d4",WALLET:"#6366f1",OTHER:"#9ca3af",
};

const STATUS_STYLES: Record<string,string> = {
  completed:"bg-green-100 text-green-700",
  refunded:"bg-amber-100 text-amber-700",
  failed:"bg-red-100 text-red-700",
};

const PAYMENT_MODES = ["CASH","UPI","CARD","BANK_TRANSFER","ONLINE","WALLET","OTHER"];

const EMPTY_FORM = {
  category:EXPENSE_CATEGORIES[0],description:"",amount:"",
  paid_to:"",payment_mode:"CASH",
  expense_date:new Date().toISOString().slice(0,10),receipt_url:"",
};

export function Payments() {
  const { currentOutlet } = useOutlet();
  const { currentStaff }  = useStaff();
  const restaurantId = currentOutlet?.id;

  const [payments, setPayments]     = useState<Payment[]>([]);
  const [expenses, setExpenses]     = useState<Expense[]>([]);
  const [sessions, setSessions]     = useState<CashSession[]>([]);
  const [loadingPay, setLoadingPay] = useState(true);
  const [loadingExp, setLoadingExp] = useState(true);
  const [loadingSes, setLoadingSes] = useState(true);

  const [paySearch, setPaySearch]         = useState("");
  const [payModeFilter, setPayModeFilter] = useState("all");
  const [payStatusFilter, setPayStatusFilter] = useState("all");
  const [expSearch, setExpSearch]         = useState("");
  const [expCatFilter, setExpCatFilter]   = useState("all");
  const today = new Date().toISOString().slice(0,10);
  const [expDateFrom, setExpDateFrom] = useState(
    new Date(Date.now()-30*86400000).toISOString().slice(0,10)
  );
  const [expDateTo, setExpDateTo] = useState(today);

  const [addExpOpen, setAddExpOpen] = useState(false);
  const [expForm, setExpForm]       = useState(EMPTY_FORM);
  const [savingExp, setSavingExp]   = useState(false);

  const [refundOpen, setRefundOpen]         = useState(false);
  const [refundPayment, setRefundPayment]   = useState<Payment|null>(null);
  const [refundPin, setRefundPin]           = useState("");
  const [refundPinErr, setRefundPinErr]     = useState(false);
  const [processingRefund, setProcessingRefund] = useState(false);

  const fetchPayments = useCallback(async () => {
    if (!restaurantId) { setLoadingPay(false); return; }
    setLoadingPay(true);
    const { data, error } = await supabase
      .from("payments")
      .select(`id,visit_id,order_id,amount,payment_mode,reference_number,status,split_type,split_number,cash_session_id,created_at,restaurant_users!payments_processed_by_fkey(name)`)
      .eq("restaurant_id", restaurantId)
      .order("created_at",{ascending:false})
      .limit(200);
    if (error) { toast.error("Failed to load payments"); setLoadingPay(false); return; }
    setPayments((data??[]).map((p:any)=>({
      id:p.id,visit_id:p.visit_id,order_id:p.order_id,amount:Number(p.amount),
      payment_mode:p.payment_mode??"OTHER",reference_number:p.reference_number,
      status:p.status,split_type:p.split_type,split_number:p.split_number,
      cash_session_id:p.cash_session_id,created_at:p.created_at,
      processed_by_name:p.restaurant_users?.name??null,
    })));
    setLoadingPay(false);
  },[restaurantId]);

  const fetchExpenses = useCallback(async () => {
    if (!restaurantId) { setLoadingExp(false); return; }
    setLoadingExp(true);
    const { data, error } = await supabase
      .from("expenses")
      .select(`id,category,description,amount,paid_to,payment_mode,expense_date,recorded_by,receipt_url,created_at,restaurant_users!expenses_recorded_by_fkey(name)`)
      .eq("restaurant_id", restaurantId)
      .gte("expense_date", expDateFrom)
      .lte("expense_date", expDateTo)
      .order("expense_date",{ascending:false});
    if (error) { toast.error("Failed to load expenses"); setLoadingExp(false); return; }
    setExpenses((data??[]).map((e:any)=>({
      id:e.id,category:e.category,description:e.description,amount:Number(e.amount),
      paid_to:e.paid_to,payment_mode:e.payment_mode,expense_date:e.expense_date,
      recorded_by:e.recorded_by,receipt_url:e.receipt_url,created_at:e.created_at,
      recorded_by_name:e.restaurant_users?.name??null,
    })));
    setLoadingExp(false);
  },[restaurantId,expDateFrom,expDateTo]);

  const fetchSessions = useCallback(async () => {
    if (!restaurantId) { setLoadingSes(false); return; }
    setLoadingSes(true);
    const { data, error } = await supabase
      .from("cash_sessions")
      .select(`id,opening_balance,closing_balance,cash_drops_total,expected_cash,variance,status,opened_at,closed_at,opener:restaurant_users!cash_sessions_opened_by_fkey(name),closer:restaurant_users!cash_sessions_closed_by_fkey(name)`)
      .eq("restaurant_id",restaurantId)
      .order("opened_at",{ascending:false})
      .limit(30);
    if (error) { toast.error("Failed to load cash sessions"); setLoadingSes(false); return; }
    setSessions((data??[]).map((s:any)=>({
      id:s.id,opening_balance:Number(s.opening_balance),
      closing_balance:s.closing_balance!=null?Number(s.closing_balance):null,
      cash_drops_total:Number(s.cash_drops_total),
      expected_cash:s.expected_cash!=null?Number(s.expected_cash):null,
      variance:s.variance!=null?Number(s.variance):null,
      status:s.status,opened_at:s.opened_at,closed_at:s.closed_at,
      opened_by_name:s.opener?.name??null,closed_by_name:s.closer?.name??null,
    })));
    setLoadingSes(false);
  },[restaurantId]);

  useEffect(()=>{ fetchPayments(); fetchExpenses(); fetchSessions(); },[fetchPayments,fetchExpenses,fetchSessions]);

  // ── Derived ──────────────────────────────────────────────────────────────
  const completedPayments = payments.filter(p=>p.status==="completed");
  const todayPayments     = completedPayments.filter(p=>p.created_at.startsWith(today));
  const totalRevenue      = completedPayments.reduce((s,p)=>s+p.amount,0);
  const todayRevenue      = todayPayments.reduce((s,p)=>s+p.amount,0);
  const totalExpenses     = expenses.reduce((s,e)=>s+e.amount,0);
  const netBalance        = totalRevenue-totalExpenses;

  const modeMap: Record<string,number> = {};
  completedPayments.forEach(p=>{ modeMap[p.payment_mode]=(modeMap[p.payment_mode]??0)+p.amount; });
  const modeChartData = Object.entries(modeMap).map(([name,value])=>({
    name,value,color:MODE_CHART_COLORS[name]??"#9ca3af",
  }));

  const dayMap: Record<string,number> = {};
  completedPayments.forEach(p=>{
    const d=p.created_at.slice(0,10);
    dayMap[d]=(dayMap[d]??0)+p.amount;
  });
  const dailyData = Object.entries(dayMap)
    .sort(([a],[b])=>a.localeCompare(b)).slice(-14)
    .map(([day,amount])=>({
      day:new Date(day).toLocaleDateString("en-IN",{day:"numeric",month:"short"}),amount,
    }));

  const catMap: Record<string,{count:number;total:number}> = {};
  expenses.forEach(e=>{
    if(!catMap[e.category]) catMap[e.category]={count:0,total:0};
    catMap[e.category].count++;
    catMap[e.category].total+=e.amount;
  });
  const categoryStats = Object.entries(catMap).map(([name,v])=>({name,...v})).sort((a,b)=>b.total-a.total);

  // ── Filtered ─────────────────────────────────────────────────────────────
  const filteredPayments = payments.filter(p=>{
    const s = paySearch.toLowerCase();
    const matchS = !s||String(p.id).includes(s)||(p.reference_number??"").toLowerCase().includes(s);
    return matchS&&(payModeFilter==="all"||p.payment_mode===payModeFilter)&&(payStatusFilter==="all"||p.status===payStatusFilter);
  });
  const filteredExpenses = expenses.filter(e=>{
    const s=expSearch.toLowerCase();
    return (!s||e.description.toLowerCase().includes(s)||(e.paid_to??"").toLowerCase().includes(s))&&(expCatFilter==="all"||e.category===expCatFilter);
  });

  // ── Handlers ─────────────────────────────────────────────────────────────
  async function handleAddExpense() {
    if (!expForm.description.trim()) { toast.error("Enter a description"); return; }
    const amt = parseFloat(expForm.amount);
    if (!amt||amt<=0) { toast.error("Enter a valid amount"); return; }
    if (!restaurantId) { toast.error("No outlet selected"); return; }
    setSavingExp(true);
    const { error } = await supabase.from("expenses").insert({
      restaurant_id:restaurantId,category:expForm.category,
      description:expForm.description.trim(),amount:amt,
      paid_to:expForm.paid_to.trim()||null,payment_mode:expForm.payment_mode,
      expense_date:expForm.expense_date,recorded_by:currentStaff?.id??null,
      receipt_url:expForm.receipt_url.trim()||null,
    });
    setSavingExp(false);
    if (error) { toast.error("Failed to save: "+error.message); return; }
    toast.success("Expense recorded");
    setAddExpOpen(false);
    setExpForm(EMPTY_FORM);
    fetchExpenses();
  }

  async function handleDeleteExpense(id: number) {
    const { error } = await supabase.from("expenses").delete().eq("id",id);
    if (error) { toast.error("Failed to delete expense"); return; }
    toast.success("Expense deleted");
    setExpenses(prev=>prev.filter(e=>e.id!==id));
  }

  async function handleRefund() {
    if (!refundPayment) return;
    if (refundPin!=="1234") { setRefundPinErr(true); return; }
    setProcessingRefund(true);
    const { error } = await supabase.from("payments").update({status:"refunded"}).eq("id",refundPayment.id);
    setProcessingRefund(false);
    if (error) { toast.error("Refund failed: "+error.message); return; }
    toast.success(`Payment #${refundPayment.id} refunded`);
    setRefundOpen(false); setRefundPayment(null); setRefundPin(""); setRefundPinErr(false);
    fetchPayments();
  }

  const fmt=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:0});
  const fmtDate=(s:string)=>new Date(s).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Billing & Payments</h1>
          <p className="text-muted-foreground text-sm mt-1">Payments, expenses and cash session overview</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={()=>{fetchPayments();fetchExpenses();fetchSessions();}}>
            <RefreshCw className="w-4 h-4 mr-1"/> Refresh
          </Button>
          <Button size="sm" className="gap-2" onClick={()=>setAddExpOpen(true)}>
            <Plus className="w-4 h-4"/> Add Expense
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label:"Today's Revenue",       value:fmt(todayRevenue),  sub:`${todayPayments.length} transactions`,    icon:TrendingUp, color:"text-green-600",  up:true  },
          { label:"Total Revenue (Period)", value:fmt(totalRevenue),  sub:`${completedPayments.length} completed`,   icon:CreditCard, color:"text-blue-600",   up:true  },
          { label:"Total Expenses (Period)",value:fmt(totalExpenses), sub:`${expenses.length} entries`,              icon:Wallet,     color:"text-red-600",    up:false },
          { label:"Net Balance",            value:fmt(netBalance),    sub:netBalance>=0?"Positive":"Deficit",        icon:Banknote,   color:netBalance>=0?"text-emerald-600":"text-red-600", up:netBalance>=0 },
        ].map(s=>(
          <Card key={s.label} className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <s.icon className={`w-4 h-4 ${s.color}`}/>
              </div>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                {s.up?<ArrowUpRight className="w-3 h-3 text-green-500"/>:<ArrowDownRight className="w-3 h-3 text-muted-foreground"/>}
                {s.sub}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="transactions">
        <TabsList className="flex-wrap gap-1">
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="cash-sessions">Cash Sessions</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* ── TRANSACTIONS ── */}
        <TabsContent value="transactions" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-40">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground"/>
              <Input className="pl-8 h-9 text-sm" placeholder="Search by ID or reference…" value={paySearch} onChange={e=>setPaySearch(e.target.value)}/>
            </div>
            <Select value={payModeFilter} onValueChange={setPayModeFilter}>
              <SelectTrigger className="h-9 w-36 text-sm"><SelectValue placeholder="Mode"/></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                {PAYMENT_MODES.map(m=><SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={payStatusFilter} onValueChange={setPayStatusFilter}>
              <SelectTrigger className="h-9 w-36 text-sm"><SelectValue placeholder="Status"/></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="refunded">Refunded</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Card className="shadow-sm">
            <CardContent className="p-0">
              {loadingPay?(
                <div className="p-6 space-y-2">{[1,2,3,4].map(i=><div key={i} className="h-12 bg-muted animate-pulse rounded"/>)}</div>
              ):filteredPayments.length===0?(
                <div className="text-center py-16 text-muted-foreground">
                  <Receipt className="w-10 h-10 mx-auto mb-3 opacity-30"/>
                  <p className="text-sm">No transactions found.</p>
                </div>
              ):(
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead><tr className="border-b bg-muted/30">
                      {["Pay ID","Visit","Order","Amount","Mode","Reference","Split","Processed By","Date","Status",""].map(h=>(
                        <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-3 whitespace-nowrap">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {filteredPayments.map(p=>(
                        <tr key={p.id} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-4 py-3 text-xs font-mono text-muted-foreground">#{p.id}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{p.visit_id?`V#${p.visit_id}`:"—"}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{p.order_id?`O#${p.order_id}`:"—"}</td>
                          <td className="px-4 py-3 text-sm font-semibold">{fmt(p.amount)}</td>
                          <td className="px-4 py-3">
                            <Badge className={`text-xs ${MODE_COLORS[p.payment_mode]??"bg-gray-100 text-gray-700"}`}>{p.payment_mode}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{p.reference_number??"—"}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {p.split_type?`${p.split_type}${p.split_number?` #${p.split_number}`:""}` :"—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{p.processed_by_name??"—"}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{fmtDate(p.created_at)}</td>
                          <td className="px-4 py-3">
                            <Badge className={`text-xs inline-flex items-center gap-1 ${STATUS_STYLES[p.status]??""}`}>
                              {p.status==="completed"&&<CheckCircle className="w-3 h-3"/>}
                              {p.status==="refunded"&&<Clock className="w-3 h-3"/>}
                              {p.status==="failed"&&<XCircle className="w-3 h-3"/>}
                              {p.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {p.status==="completed"&&(
                              <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 hover:text-red-700"
                                onClick={()=>{setRefundPayment(p);setRefundPin("");setRefundPinErr(false);setRefundOpen(true);}}>
                                Refund
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── EXPENSES ── */}
        <TabsContent value="expenses" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-40">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground"/>
              <Input className="pl-8 h-9 text-sm" placeholder="Search description or vendor…" value={expSearch} onChange={e=>setExpSearch(e.target.value)}/>
            </div>
            <Select value={expCatFilter} onValueChange={setExpCatFilter}>
              <SelectTrigger className="h-9 w-40 text-sm"><SelectValue placeholder="Category"/></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {EXPENSE_CATEGORIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1 text-xs">
              <Label className="text-xs text-muted-foreground">From</Label>
              <Input type="date" className="h-9 text-xs w-36" value={expDateFrom} onChange={e=>setExpDateFrom(e.target.value)}/>
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input type="date" className="h-9 text-xs w-36" value={expDateTo} onChange={e=>setExpDateTo(e.target.value)}/>
            </div>
          </div>

          {categoryStats.length>0&&(
            <div className="flex flex-wrap gap-2">
              {categoryStats.slice(0,6).map(c=>(
                <button key={c.name}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-opacity ${CATEGORY_COLORS[c.name]??"bg-gray-100 text-gray-700"} ${expCatFilter===c.name?"opacity-100 ring-1 ring-current":"opacity-80 hover:opacity-100"}`}
                  onClick={()=>setExpCatFilter(expCatFilter===c.name?"all":c.name)}>
                  <Tag className="w-3 h-3"/>{c.name} — {fmt(c.total)}
                </button>
              ))}
            </div>
          )}

          <Card className="shadow-sm">
            <CardContent className="p-0">
              {loadingExp?(
                <div className="p-6 space-y-2">{[1,2,3].map(i=><div key={i} className="h-12 bg-muted animate-pulse rounded"/>)}</div>
              ):filteredExpenses.length===0?(
                <div className="text-center py-16 text-muted-foreground">
                  <Wallet className="w-10 h-10 mx-auto mb-3 opacity-30"/>
                  <p className="text-sm">No expenses found.</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={()=>setAddExpOpen(true)}>
                    <Plus className="w-3 h-3 mr-1"/> Add first expense
                  </Button>
                </div>
              ):(
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead><tr className="border-b bg-muted/30">
                      {["Description","Category","Amount","Date","Paid To","Mode","Recorded By","Receipt",""].map(h=>(
                        <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-3 whitespace-nowrap">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {filteredExpenses.map(e=>(
                        <tr key={e.id} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-4 py-3 text-sm font-medium max-w-[180px] truncate">{e.description}</td>
                          <td className="px-4 py-3">
                            <Badge className={`text-xs ${CATEGORY_COLORS[e.category]??"bg-gray-100 text-gray-700"}`}>{e.category}</Badge>
                          </td>
                          <td className="px-4 py-3 text-sm font-semibold">{fmt(e.amount)}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{e.expense_date}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{e.paid_to??"—"}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className={`text-xs ${MODE_COLORS[e.payment_mode]??""}`}>{e.payment_mode}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{e.recorded_by_name??"—"}</td>
                          <td className="px-4 py-3">
                            {e.receipt_url?(
                              <a href={e.receipt_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline flex items-center gap-1">
                                <FileText className="w-3 h-3"/>View
                              </a>
                            ):<span className="text-xs text-muted-foreground">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <Button variant="ghost" size="sm" className="h-7 text-xs text-red-500 hover:text-red-600"
                              onClick={()=>handleDeleteExpense(e.id)}>Delete</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30 border-t font-semibold">
                        <td colSpan={2} className="px-4 py-3 text-sm">Total</td>
                        <td className="px-4 py-3 text-sm">{fmt(filteredExpenses.reduce((s,e)=>s+e.amount,0))}</td>
                        <td colSpan={6}/>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── CASH SESSIONS ── */}
        <TabsContent value="cash-sessions" className="mt-4">
          <Card className="shadow-sm">
            <CardContent className="p-0">
              {loadingSes?(
                <div className="p-6 space-y-2">{[1,2,3].map(i=><div key={i} className="h-12 bg-muted animate-pulse rounded"/>)}</div>
              ):sessions.length===0?(
                <div className="text-center py-16 text-muted-foreground">
                  <Banknote className="w-10 h-10 mx-auto mb-3 opacity-30"/>
                  <p className="text-sm">No cash sessions found.</p>
                </div>
              ):(
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead><tr className="border-b bg-muted/30">
                      {["ID","Status","Opened By","Opened At","Opening Bal.","Cash Drops","Expected","Closing Bal.","Variance","Closed By","Closed At"].map(h=>(
                        <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-3 whitespace-nowrap">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {sessions.map(s=>{
                        const varExceeded=s.variance!=null&&Math.abs(s.variance)>200;
                        return(
                          <tr key={s.id} className="border-b last:border-0 hover:bg-muted/20">
                            <td className="px-4 py-3 text-xs font-mono text-muted-foreground">#{s.id}</td>
                            <td className="px-4 py-3">
                              <Badge className={`text-xs ${s.status==="open"?"bg-green-100 text-green-700":"bg-gray-100 text-gray-700"}`}>{s.status}</Badge>
                            </td>
                            <td className="px-4 py-3 text-sm">{s.opened_by_name??"—"}</td>
                            <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{fmtDate(s.opened_at)}</td>
                            <td className="px-4 py-3 text-sm font-medium">{fmt(s.opening_balance)}</td>
                            <td className="px-4 py-3 text-sm">{fmt(s.cash_drops_total)}</td>
                            <td className="px-4 py-3 text-sm">{s.expected_cash!=null?fmt(s.expected_cash):"—"}</td>
                            <td className="px-4 py-3 text-sm">{s.closing_balance!=null?fmt(s.closing_balance):"—"}</td>
                            <td className={`px-4 py-3 text-sm font-semibold ${varExceeded?"text-red-600":"text-green-600"}`}>
                              {s.variance!=null?(
                                <span className="flex items-center gap-1">
                                  {s.variance>=0?"+":""}{fmt(s.variance)}
                                  {varExceeded&&<AlertCircle className="w-3 h-3"/>}
                                </span>
                              ):"—"}
                            </td>
                            <td className="px-4 py-3 text-sm">{s.closed_by_name??"—"}</td>
                            <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                              {s.closed_at?fmtDate(s.closed_at):"—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── ANALYTICS ── */}
        <TabsContent value="analytics" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="shadow-sm">
              <CardHeader><CardTitle className="text-sm">Daily Revenue (Last 14 Days)</CardTitle></CardHeader>
              <CardContent>
                {dailyData.length===0?(
                  <p className="text-sm text-muted-foreground text-center py-8">No payment data available.</p>
                ):(
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3"/>
                      <XAxis dataKey="day" tick={{fontSize:10}}/>
                      <YAxis tick={{fontSize:10}} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                      <Tooltip formatter={(v:any)=>[`₹${Number(v).toLocaleString("en-IN")}`,"Revenue"]}/>
                      <Bar dataKey="amount" fill="#3b82f6" radius={[4,4,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader><CardTitle className="text-sm">Payment Mode Breakdown</CardTitle></CardHeader>
              <CardContent>
                {modeChartData.length===0?(
                  <p className="text-sm text-muted-foreground text-center py-8">No payment data available.</p>
                ):(
                  <>
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={modeChartData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                          {modeChartData.map((e,i)=><Cell key={i} fill={e.color}/>)}
                        </Pie>
                        <Tooltip formatter={(v:any)=>[`₹${Number(v).toLocaleString("en-IN")}`,""]}/>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap justify-center gap-3 mt-2">
                      {modeChartData.map(p=>(
                        <div key={p.name} className="flex items-center gap-1 text-xs">
                          <div className="w-2 h-2 rounded-full" style={{background:p.color}}/>
                          {p.name} — {fmt(p.value)}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {categoryStats.length>0&&(
            <Card className="shadow-sm">
              <CardHeader><CardTitle className="text-sm">Expense Breakdown by Category</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={Math.max(160,categoryStats.length*36)}>
                  <BarChart data={categoryStats} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3"/>
                    <XAxis type="number" tick={{fontSize:10}} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                    <YAxis dataKey="name" type="category" width={110} tick={{fontSize:11}}/>
                    <Tooltip formatter={(v:any)=>[`₹${Number(v).toLocaleString("en-IN")}`,"Amount"]}/>
                    <Bar dataKey="total" fill="#f97316" radius={[0,4,4,0]}/>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card className="shadow-sm">
            <CardHeader><CardTitle className="text-sm">Period Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-6 text-center">
                {[
                  {label:"Gross Revenue", value:totalRevenue,  color:"text-green-600"},
                  {label:"Total Expenses",value:totalExpenses, color:"text-red-600"},
                  {label:"Net Balance",   value:netBalance,    color:netBalance>=0?"text-emerald-600":"text-red-600"},
                ].map(r=>(
                  <div key={r.label}>
                    <p className="text-xs text-muted-foreground">{r.label}</p>
                    <p className={`text-2xl font-bold mt-1 ${r.color}`}>{fmt(r.value)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Expense Dialog */}
      <Dialog open={addExpOpen} onOpenChange={v=>{setAddExpOpen(v);if(!v)setExpForm(EMPTY_FORM);}}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Record Expense</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={expForm.category} onValueChange={v=>setExpForm(f=>({...f,category:v}))}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{EXPENSE_CATEGORIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" value={expForm.expense_date} onChange={e=>setExpForm(f=>({...f,expense_date:e.target.value}))}/>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input placeholder="e.g. Vegetable purchase from vendor" value={expForm.description} onChange={e=>setExpForm(f=>({...f,description:e.target.value}))}/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Amount (₹)</Label>
                <Input type="number" min="1" placeholder="0" value={expForm.amount} onChange={e=>setExpForm(f=>({...f,amount:e.target.value}))}/>
              </div>
              <div className="space-y-1">
                <Label>Payment Mode</Label>
                <Select value={expForm.payment_mode} onValueChange={v=>setExpForm(f=>({...f,payment_mode:v}))}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{PAYMENT_MODES.map(m=><SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Paid To (Vendor)</Label>
                <Input placeholder="Vendor name" value={expForm.paid_to} onChange={e=>setExpForm(f=>({...f,paid_to:e.target.value}))}/>
              </div>
              <div className="space-y-1">
                <Label>Receipt URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input placeholder="https://…" value={expForm.receipt_url} onChange={e=>setExpForm(f=>({...f,receipt_url:e.target.value}))}/>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={()=>setAddExpOpen(false)}>Cancel</Button>
            <Button onClick={handleAddExpense} disabled={savingExp}>{savingExp?"Saving…":"Save Expense"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Refund Dialog */}
      <Dialog open={refundOpen} onOpenChange={v=>{setRefundOpen(v);if(!v){setRefundPin("");setRefundPinErr(false);}}}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Process Refund</DialogTitle></DialogHeader>
          {refundPayment&&(
            <div className="space-y-4 py-2">
              <div className="bg-muted/40 rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Payment ID</span><span className="font-mono">#{refundPayment.id}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-semibold text-red-600">{fmt(refundPayment.amount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Mode</span><span>{refundPayment.payment_mode}</span></div>
                {refundPayment.visit_id&&<div className="flex justify-between"><span className="text-muted-foreground">Visit</span><span>#{refundPayment.visit_id}</span></div>}
              </div>
              <div className="space-y-1">
                <Label>Manager Authorization PIN</Label>
                <Input type="password" maxLength={4} placeholder="••••" value={refundPin}
                  onChange={e=>{setRefundPin(e.target.value);setRefundPinErr(false);}}/>
                {refundPinErr&&<p className="text-xs text-red-600 flex items-center gap-1 mt-1"><AlertCircle className="w-3 h-3"/>Incorrect PIN.</p>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={()=>setRefundOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleRefund} disabled={refundPin.length<4||processingRefund}>
              {processingRefund?"Processing…":"Confirm Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}