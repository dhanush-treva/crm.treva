import type { ReactNode } from "react";
import { useState } from "react";
import {
  CreditCard, TrendingUp, AlertCircle, CheckCircle, Clock,
  Plus, Search, Filter, Download, Trash2,
  FileText, ChevronLeft, Printer,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input }  from "../../components/ui/input";
import { Badge }  from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";

// ─────────────────────────────────────────────────────────────────────────────
// A4 Invoice Preview — exact treva-invoice template
// ─────────────────────────────────────────────────────────────────────────────

const GlobeIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);
const MailIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);
const PhoneIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.07 11.5 19.79 19.79 0 0 1 1 2.85 2 2 0 0 1 2.82 1h3a2 2 0 0 1 2 1.72c.27.96.5 1.9.7 2.81a2 2 0 0 1-.45 2.11l-.91.91a16 16 0 0 0 8.29 8.29l.91-.91a2 2 0 0 1 2.11-.45c.91.2 1.85.43 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);
const PrintSvgIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <div onClick={onChange} style={{ width: 28, height: 16, borderRadius: 8, background: checked ? "#22c55e" : "#cbd5e1", position: "relative", cursor: "pointer", transition: "background 0.2s", flexShrink: 0 }}>
      <div style={{ position: "absolute", top: 2, left: checked ? 13 : 2, width: 12, height: 12, borderRadius: "50%", background: "#fff", transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }} />
    </div>
  );
}

function CompanyLogo({ name }: { name: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <div style={{ width: 38, height: 7, background: "#00b5d8", borderRadius: 1 }} />
        <div style={{ width: 25, height: 7, background: "#00b5d8", borderRadius: 1 }} />
      </div>
      <span style={{ fontSize: 38, fontWeight: 900, letterSpacing: 1, color: "#111", lineHeight: 1 }}>
        {name || "TREVA"}
      </span>
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

type InvoiceStatus = "Paid" | "Pending" | "Overdue" | "Draft";

interface InvItem {
  id: number;
  description: string;
  subtext: string;
  note: string;
  price: number;
  qty: number;
}

interface InvData {
  // Company
  companyName: string;
  website: string;
  email: string;
  phone: string;
  sacCode: string;
  logoUrl: string | null;
  watermarkText: string;
  watermarkSize: number;
  // Invoice meta
  invoiceType: string;
  invoiceNumber: string;
  invoiceDate: string;
  currency: string;
  gstRate: number;
  // Line items
  items: InvItem[];
  // Client
  billedToName: string;
  billedToGSTIN: string;
  billedToAddress: string;
  // Payee
  paymentToName: string;
  paymentToAddress: string;
  // Bank
  accountName: string;
  accountNo: string;
  ifsc: string;
  pan: string;
  gstin: string;
  // Status
  status: InvoiceStatus;
}

interface ShowFlags {
  website: boolean; email: boolean; phone: boolean; sacCode: boolean;
  watermark: boolean; gst: boolean; invoiceNumber: boolean; invoiceDate: boolean;
  billedTo: boolean; billedToGSTIN: boolean; billedToAddress: boolean;
  paymentTo: boolean; bankDetails: boolean;
}

// ── Stored invoice list entry ─────────────────────────────────────────────────
interface StoredInvoice {
  id: number;
  data: InvData;
  created_at: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const CURRENCIES: Record<string, string> = { INR: "₹", USD: "$", EUR: "€" };
const GST_RATES = [0, 5, 12, 18, 28];
const COMPANY_DEFAULTS = {
  companyName: "TREVA",
  website: "www.treva.in",
  email: "info@treva.in",
  phone: "+91-7022922526",
  sacCode: "998361",
  watermarkText: "TREVA",
  paymentToName: "TREVAA 360 MARKETING PRIVATE LIMITED",
  paymentToAddress: "#93/2nd floor, 8th E cross, 14th Main,\nAttiguppe, Vijayanagar, Bengaluru 560040",
  accountName: "TREVAA 360 MARKETING PRIVATE LIMITED",
  accountNo: "053561900002195",
  ifsc: "YESB0000535",
  pan: "AKMPS0771N",
  gstin: "29AALCT7207L1ZQ",
};

function todayStr() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2,"0")}-${String(d.getMonth()+1).padStart(2,"0")}-${d.getFullYear()}`;
}
function todayISO() { return new Date().toISOString().slice(0, 10); }

function makeEmpty(): InvData {
  return {
    ...COMPANY_DEFAULTS,
    logoUrl: null, watermarkSize: 75,
    invoiceType: "INVOICE", invoiceNumber: "", invoiceDate: todayStr(),
    currency: "INR", gstRate: 18,
    items: [{ id: 1, description: "", subtext: "", note: "", price: 0, qty: 1 }],
    billedToName: "", billedToGSTIN: "", billedToAddress: "",
    status: "Draft",
  };
}

const defaultShow: ShowFlags = {
  website: true, email: true, phone: true, sacCode: true, watermark: true,
  gst: true, invoiceNumber: true, invoiceDate: true,
  billedTo: true, billedToGSTIN: true, billedToAddress: true,
  paymentTo: true, bankDetails: true,
};

// ── Seed data ─────────────────────────────────────────────────────────────────
const SEED: StoredInvoice[] = [
  {
    id: 1, created_at: "2026-02-01",
    data: { ...COMPANY_DEFAULTS, logoUrl: null, watermarkSize: 75, invoiceType: "INVOICE", invoiceNumber: "NSALON0001", invoiceDate: "01-02-2026", currency: "INR", gstRate: 18, status: "Paid",
      items: [{ id: 1, description: "Performance Marketing", subtext: "February Month", note: "", price: 10000, qty: 1 }],
      billedToName: "N SALON", billedToGSTIN: "29CJBPP7555H1ZQ", billedToAddress: "No-5, First floor, Income Tax Layout,\nChandra Layout Main Road, Vijayanagara,\nBengaluru- 560040" },
  },
  {
    id: 2, created_at: "2026-03-02",
    data: { ...COMPANY_DEFAULTS, logoUrl: null, watermarkSize: 75, invoiceType: "INVOICE", invoiceNumber: "NSALON0002", invoiceDate: "02-03-2026", currency: "INR", gstRate: 18, status: "Pending",
      items: [{ id: 1, description: "Performance Marketing", subtext: "March Month", note: "NOTE: Ad spends up to ₹30,000 will be covered under the base plan.", price: 10000, qty: 1 }],
      billedToName: "N SALON", billedToGSTIN: "29CJBPP7555H1ZQ", billedToAddress: "No-5, First floor, Income Tax Layout,\nChandra Layout Main Road, Vijayanagara,\nBengaluru- 560040" },
  },
  {
    id: 3, created_at: "2026-01-15",
    data: { ...COMPANY_DEFAULTS, logoUrl: null, watermarkSize: 75, invoiceType: "INVOICE", invoiceNumber: "WDGTZ0001", invoiceDate: "15-01-2026", currency: "INR", gstRate: 18, status: "Paid",
      items: [{ id: 1, description: "CRM Gold Plan", subtext: "Annual License", note: "", price: 5600, qty: 1 }],
      billedToName: "Widgetz.io", billedToGSTIN: "", billedToAddress: "Portland, OR, USA" },
  },
  {
    id: 4, created_at: "2026-02-28",
    data: { ...COMPANY_DEFAULTS, logoUrl: null, watermarkSize: 75, invoiceType: "INVOICE", invoiceNumber: "ACME0001", invoiceDate: "28-02-2026", currency: "INR", gstRate: 18, status: "Overdue",
      items: [{ id: 1, description: "Basic CRM Setup", subtext: "One-time setup", note: "", price: 100, qty: 1 }],
      billedToName: "Acme Inc", billedToGSTIN: "", billedToAddress: "New York, NY, USA" },
  },
];

// ── Calc helpers ──────────────────────────────────────────────────────────────
const calcSubtotal = (d: InvData) => d.items.reduce((s, i) => s + i.price * i.qty, 0);
const calcGst      = (d: InvData) => Math.round(calcSubtotal(d) * d.gstRate / 100);
const calcTotal    = (d: InvData, show: ShowFlags) => calcSubtotal(d) + (show.gst ? calcGst(d) : 0);
const fmtMoney     = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// ── Status styles ─────────────────────────────────────────────────────────────
const STATUS_STYLE: Record<InvoiceStatus, string> = {
  Paid:    "bg-green-100 text-green-700",
  Pending: "bg-amber-100 text-amber-700",
  Overdue: "bg-red-100 text-red-700",
  Draft:   "bg-slate-100 text-slate-600",
};
const STATUS_ICON: Record<InvoiceStatus, ReactNode> = {
  Paid:    <CheckCircle className="w-3.5 h-3.5 text-green-500" />,
  Pending: <Clock       className="w-3.5 h-3.5 text-amber-500" />,
  Overdue: <AlertCircle className="w-3.5 h-3.5 text-red-500"   />,
  Draft:   <FileText    className="w-3.5 h-3.5 text-slate-400" />,
};

// ─────────────────────────────────────────────────────────────────────────────
// A4 Preview Component
// ─────────────────────────────────────────────────────────────────────────────
function A4Preview({ d, show }: { d: InvData; show: ShowFlags }) {
  const sym      = CURRENCIES[d.currency] || "₹";
  const subtotal = calcSubtotal(d);
  const gst      = calcGst(d);
  const total    = calcTotal(d, show);

  return (
    <div id="a4-invoice-preview" style={{
      fontFamily: "'Helvetica Neue', Arial, sans-serif",
      background: "#fff", width: 794, height: 1123,
      position: "relative", overflow: "hidden",
      boxSizing: "border-box", color: "#111",
    }}>
      {/* Top decorative dual-shade bar */}
      <div style={{ display: "flex", height: 10, position: "absolute", top: 0, left: 0, right: 0, zIndex: 2 }}>
        <div style={{ flex: 1, background: "#555555" }} />
        <div style={{ flex: 1, background: "#111111" }} />
      </div>

      {/* Bottom decorative dual-shade bar */}
      <div style={{ display: "flex", height: 10, position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 2 }}>
        <div style={{ flex: 1, background: "#555555" }} />
        <div style={{ flex: 1, background: "#111111" }} />
      </div>

      {/* Watermark */}
      {show.watermark && (d.watermarkText || d.logoUrl) && (
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", userSelect: "none", zIndex: 0, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {d.logoUrl
            ? <img src={d.logoUrl} alt="" style={{ width: `${(d.watermarkSize/100)*500}px`, opacity: 0.06, objectFit: "contain" }} />
            : <span style={{ fontSize: Math.round(150*d.watermarkSize/100), fontWeight: 900, color: "rgba(0,0,0,0.05)", letterSpacing: 14, whiteSpace: "nowrap" }}>{d.watermarkText}</span>
          }
        </div>
      )}

      {/* Content */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%", padding: "40px 48px", boxSizing: "border-box" }}>

        {/* Invoice serial number — top-most left */}
        <div style={{ fontSize: 9, fontWeight: 700, color: "#555", marginBottom: 8, letterSpacing: 0.5 }}>
          {d.invoiceNumber}
        </div>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          {d.logoUrl
            ? <img src={d.logoUrl} alt="logo" style={{ height: 54, objectFit: "contain" }} />
            : <CompanyLogo name={d.companyName} />}
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 3, color: "#111", lineHeight: 1 }}>{d.invoiceType}</div>
            {show.sacCode && <div style={{ fontSize: 11.5, fontWeight: 700, color: "#111", marginTop: 5, letterSpacing: 0.5 }}>SAC CODE: {d.sacCode}</div>}
          </div>
        </div>

        {/* Contact bar */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", alignItems: "center", fontSize: 12, padding: "9px 0", borderTop: "1.5px solid #111", borderBottom: "1.5px solid #111", marginBottom: 14 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, visibility: show.website ? "visible" : "hidden" }}><GlobeIcon /> {d.website}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", fontWeight: 600, visibility: show.email ? "visible" : "hidden" }}><MailIcon /> {d.email}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end", fontWeight: 600, visibility: show.phone ? "visible" : "hidden" }}><PhoneIcon /> {d.phone}</span>
        </div>

        {/* Invoice meta */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 18 }}>
          {show.invoiceNumber && <div>INVOICE - <strong>{d.invoiceNumber}</strong></div>}
          {show.invoiceDate   && <div>INVOICE DATE - <strong>{d.invoiceDate}</strong></div>}
        </div>

        {/* Items table */}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#111", color: "#fff" }}>
              {[
                { l: "NO.",              a: "center" as const, w: "5%"  },
                { l: "ITEM DESCRIPTION", a: "left"   as const, w: "46%" },
                { l: "PRICE",            a: "right"  as const, w: "16%" },
                { l: "QTY / HR",         a: "right"  as const, w: "16%" },
                { l: "SUBTOTAL",         a: "right"  as const, w: "17%" },
              ].map(({ l, a, w }) => (
                <th key={l} style={{ padding: "11px 10px", textAlign: a, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, width: w }}>{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.items.map((item, idx) => (
              <tr key={item.id} style={{ borderBottom: "1px solid #e8e8e8" }}>
                <td style={{ padding: "14px 10px", textAlign: "center", verticalAlign: "top", fontSize: 14 }}>{idx + 1}</td>
                <td style={{ padding: "14px 10px", verticalAlign: "top" }}>
                  <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.2 }}>{item.description}</div>
                  {item.subtext && <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 2, lineHeight: 1.3 }}>{item.subtext}</div>}
                  {item.note    && <div style={{ fontSize: 10.5, color: "#555", marginTop: 6, lineHeight: 1.5 }}>{item.note}</div>}
                </td>
                <td style={{ padding: "14px 10px", textAlign: "right", verticalAlign: "top", fontSize: 14 }}>{sym}{item.price.toLocaleString("en-IN")}</td>
                <td style={{ padding: "14px 10px", textAlign: "right", verticalAlign: "top", fontSize: 14 }}>{item.qty}</td>
                <td style={{ padding: "14px 10px", textAlign: "right", verticalAlign: "top", fontSize: 14 }}>{sym}{(item.price * item.qty).toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ flex: 1, minHeight: 40 }} />

        {/* Totals */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 2 }}>
          <div style={{ width: 320 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", fontSize: 14 }}>
              <span>Subtotal</span><span>{sym}{subtotal.toLocaleString("en-IN")}</span>
            </div>
            {show.gst && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", fontSize: 14, fontWeight: 600 }}>
                <span>GST {d.gstRate}%</span><span>{sym}{gst.toLocaleString("en-IN")}</span>
              </div>
            )}
          </div>
        </div>

        {/* Grand total bar — two-shade */}
        <div style={{ display: "flex", marginBottom: 18, marginLeft: -48, marginRight: -48, color: "#fff" }}>
          <div style={{ flex: 0.45, background: "#1f1f1f", padding: "13px 10px 13px 48px" }} />
          <div style={{ flex: 0.55, background: "#000000", padding: "13px 48px 13px 10px", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 0 }}>
            <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: "#fff" }}>GRAND TOTAL</span>
            <span style={{ fontSize: 13, fontWeight: 700, marginLeft: 32, letterSpacing: 0.5, color: "#fff" }}>{d.currency}</span>
            <span style={{ fontSize: 18, fontWeight: 700, marginLeft: 20, minWidth: 90, textAlign: "right", color: "#fff" }}>{sym}{total.toLocaleString("en-IN")}</span>
          </div>
        </div>

        {/* Billed To / Payment To */}
        {(show.billedTo || show.paymentTo) && (
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16, gap: 20 }}>
            {show.billedTo && (
              <div style={{ fontSize: 12 }}>
                <div style={{ color: "#555", marginBottom: 3, fontSize: 11.5 }}>Billed to:</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{d.billedToName}</div>
                {show.billedToGSTIN && d.billedToGSTIN && <div style={{ fontWeight: 700, fontSize: 12, marginTop: 1 }}>GSTIN: {d.billedToGSTIN}</div>}
                {show.billedToAddress && <div style={{ color: "#444", marginTop: 3, whiteSpace: "pre-line", fontSize: 11.5, lineHeight: 1.6 }}>{d.billedToAddress}</div>}
              </div>
            )}
            {show.paymentTo && (
              <div style={{ fontSize: 12, textAlign: "right" }}>
                <div style={{ color: "#555", marginBottom: 3, fontSize: 11.5 }}>Payment to:</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{d.paymentToName}</div>
                <div style={{ color: "#444", marginTop: 3, whiteSpace: "pre-line", fontSize: 11.5, lineHeight: 1.6 }}>{d.paymentToAddress}</div>
              </div>
            )}
          </div>
        )}

        {/* Bank details */}
        {show.bankDetails && (
          <div style={{ borderTop: "1.5px solid #111", paddingTop: 10, fontSize: 12, fontWeight: 700, lineHeight: 1.75 }}>
            <div>Account Name - {d.accountName}</div>
            <div>Account No. - {d.accountNo}</div>
            <div>IFSC - {d.ifsc}</div>
            <div>PAN - {d.pan}</div>
            <div>GSTIN - {d.gstin}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Settings / Editor left panel
// ─────────────────────────────────────────────────────────────────────────────
function SettingsPanel({
  d, show, onChange, onToggle, onChangeItem, onAddItem, onRemoveItem, onLogoUpload, isNew,
}: {
  d: InvData;
  show: ShowFlags;
  onChange: <K extends keyof InvData>(k: K, v: InvData[K]) => void;
  onToggle: (k: keyof ShowFlags) => void;
  onChangeItem: (id: number, k: keyof InvItem, v: string | number) => void;
  onAddItem: () => void;
  onRemoveItem: (id: number) => void;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isNew: boolean;
}) {
  const inp: React.CSSProperties = { width: "100%", border: "1px solid #e0e0e0", borderRadius: 4, padding: "5px 9px", fontSize: 12, outline: "none", boxSizing: "border-box", background: "#fff", color: "#111" };
  const ta:  React.CSSProperties = { ...inp, resize: "vertical", minHeight: 52 };

  const Sec = ({ title, toggleKey }: { title: string; toggleKey?: keyof ShowFlags }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: "#999", marginTop: 18, marginBottom: 8, borderBottom: "1px solid #ebebeb", paddingBottom: 4 }}>
      <span>{title}</span>
      {toggleKey && <Toggle checked={show[toggleKey]} onChange={() => onToggle(toggleKey)} />}
    </div>
  );

  const Row = ({ label, toggleKey, children }: { label: string; toggleKey?: keyof ShowFlags; children: React.ReactNode }) => (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
        <label style={{ fontSize: 11, color: "#777" }}>{label}</label>
        {toggleKey && <Toggle checked={show[toggleKey]} onChange={() => onToggle(toggleKey)} />}
      </div>
      {children}
    </div>
  );

  return (
    <div style={{ width: 280, minWidth: 280, background: "#fff", overflowY: "auto", borderRight: "1px solid #e5e5e5", padding: "12px 14px 40px", fontFamily: "'DM Sans','Helvetica Neue',Arial,sans-serif" }}>

      {/* Branding */}
      <Sec title="Branding" />
      <Row label="Logo Upload">
        <input type="file" accept="image/*" onChange={onLogoUpload} style={{ fontSize: 11, color: "#555" }} />
        {d.logoUrl && (
          <div style={{ marginTop: 5, display: "flex", gap: 8, alignItems: "center" }}>
            <img src={d.logoUrl} alt="logo" style={{ height: 22 }} />
            <button onClick={() => onChange("logoUrl", null)} style={{ fontSize: 10, color: "#e00", background: "none", border: "none", cursor: "pointer" }}>Remove</button>
          </div>
        )}
      </Row>
      <Row label="Company Name"><input style={inp} value={d.companyName} onChange={e => onChange("companyName", e.target.value)} /></Row>
      <Row label="Watermark" toggleKey="watermark">
        <input style={inp} value={d.watermarkText} onChange={e => onChange("watermarkText", e.target.value)} placeholder="Company name" />
      </Row>
      {show.watermark && (
        <Row label={`Watermark Size — ${d.watermarkSize}%`}>
          <div style={{ display: "flex", gap: 5 }}>
            {[25, 50, 75, 100].map(s => (
              <button key={s} onClick={() => onChange("watermarkSize", s)} style={{ flex: 1, padding: "4px 0", fontSize: 10, fontWeight: 600, border: `1px solid ${d.watermarkSize===s?"#111":"#ddd"}`, background: d.watermarkSize===s?"#111":"#fff", color: d.watermarkSize===s?"#fff":"#555", borderRadius: 3, cursor: "pointer" }}>{s}%</button>
            ))}
          </div>
        </Row>
      )}
      <Row label="Website" toggleKey="website"><input style={inp} value={d.website} onChange={e => onChange("website", e.target.value)} /></Row>
      <Row label="Email"   toggleKey="email">  <input style={inp} value={d.email}   onChange={e => onChange("email",   e.target.value)} /></Row>
      <Row label="Phone"   toggleKey="phone">  <input style={inp} value={d.phone}   onChange={e => onChange("phone",   e.target.value)} /></Row>
      <Row label="SAC Code" toggleKey="sacCode"><input style={inp} value={d.sacCode} onChange={e => onChange("sacCode", e.target.value)} /></Row>

      {/* Invoice details */}
      <Sec title="Invoice Details" />
      <Row label="Type">
        <select style={inp} value={d.invoiceType} onChange={e => onChange("invoiceType", e.target.value)}>
          <option value="INVOICE">INVOICE</option>
          <option value="PROFORMA">PROFORMA</option>
          <option value="QUOTATION">QUOTATION</option>
        </select>
        {d.invoiceType === "PROFORMA" && (
          <div style={{ fontSize: 10, color: "#f59e0b", marginTop: 3, fontWeight: 600, letterSpacing: 0.3 }}>
            (tracked separately)
          </div>
        )}
      </Row>
      <Row label="Number" toggleKey="invoiceNumber">
        <input
          style={{ ...inp, ...(isNew ? {} : { background: "#f5f5f5", color: "#888", cursor: "not-allowed" }) }}
          value={d.invoiceNumber}
          onChange={e => { if (isNew) onChange("invoiceNumber", e.target.value); }}
          readOnly={!isNew}
          placeholder={d.invoiceType === "PROFORMA" ? "NSALON0001P" : "NSALON0001"}
        />
        {!isNew && (
          <div style={{ fontSize: 10, color: "#f59e0b", marginTop: 3 }}>⚠️ Invoice numbers are locked. Contact Admin to change.</div>
        )}
        {isNew && (
          <div style={{ fontSize: 10, color: "#aaa", marginTop: 3, lineHeight: 1.5 }}>
            Format: [CLIENT_CODE][0001] for Invoice, [CLIENT_CODE][0001]P for Proforma
          </div>
        )}
      </Row>
      <Row label="Date"   toggleKey="invoiceDate">  <input style={inp} value={d.invoiceDate}   onChange={e => onChange("invoiceDate",   e.target.value)} placeholder="DD-MM-YYYY" /></Row>
      <Row label="Currency">
        <select style={inp} value={d.currency} onChange={e => onChange("currency", e.target.value)}>
          <option>INR</option><option>USD</option><option>EUR</option>
        </select>
      </Row>
      <Row label="GST Rate" toggleKey="gst">
        <select style={inp} value={d.gstRate} onChange={e => onChange("gstRate", Number(e.target.value))}>
          {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
        </select>
      </Row>
      <Row label="Status">
        <select style={inp} value={d.status} onChange={e => onChange("status", e.target.value as InvoiceStatus)}>
          {(["Draft","Pending","Paid","Overdue"] as const).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </Row>

      {/* Line items */}
      <Sec title="Line Items" />
      {d.items.map((item, idx) => (
        <div key={item.id} style={{ background: "#f8f8f8", border: "1px solid #e8e8e8", borderRadius: 6, padding: 10, marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
            <span style={{ fontWeight: 700, fontSize: 11, color: "#444" }}>Item {idx + 1}</span>
            {d.items.length > 1 && <button onClick={() => onRemoveItem(item.id)} style={{ background: "none", border: "none", color: "#e00", fontSize: 11, cursor: "pointer" }}>✕</button>}
          </div>
          <Row label="Description"><input style={inp} value={item.description} onChange={e => onChangeItem(item.id, "description", e.target.value)} placeholder="Service name" /></Row>
          <Row label="Sub-label">  <input style={inp} value={item.subtext}     onChange={e => onChangeItem(item.id, "subtext",     e.target.value)} placeholder="Month / Period" /></Row>
          <Row label="Note">       <textarea style={ta} value={item.note}      onChange={e => onChangeItem(item.id, "note",        e.target.value)} placeholder="Optional note…" /></Row>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
            <Row label="Price (₹)"><input style={inp} type="number" value={item.price} onChange={e => onChangeItem(item.id, "price", e.target.value)} /></Row>
            <Row label="Qty / Hr"> <input style={inp} type="number" value={item.qty}   onChange={e => onChangeItem(item.id, "qty",   e.target.value)} /></Row>
          </div>
        </div>
      ))}
      <button onClick={onAddItem} style={{ width: "100%", border: "1px dashed #bbb", background: "none", padding: "6px", fontSize: 11, borderRadius: 4, color: "#666", marginBottom: 2, cursor: "pointer" }}>+ Add Item</button>

      {/* Billed to */}
      <Sec title="Billed To" toggleKey="billedTo" />
      {show.billedTo && (
        <>
          <Row label="Client Name"><input style={inp} value={d.billedToName}    onChange={e => onChange("billedToName",    e.target.value)} /></Row>
          <Row label="GSTIN" toggleKey="billedToGSTIN"><input style={inp} value={d.billedToGSTIN} onChange={e => onChange("billedToGSTIN", e.target.value)} /></Row>
          <Row label="Address" toggleKey="billedToAddress"><textarea style={ta} value={d.billedToAddress} onChange={e => onChange("billedToAddress", e.target.value)} /></Row>
        </>
      )}

      {/* Payment to */}
      <Sec title="Payment To" toggleKey="paymentTo" />
      {show.paymentTo && (
        <>
          <Row label="Company Name"><input style={inp} value={d.paymentToName}    onChange={e => onChange("paymentToName",    e.target.value)} /></Row>
          <Row label="Address">     <textarea style={ta} value={d.paymentToAddress} onChange={e => onChange("paymentToAddress", e.target.value)} /></Row>
        </>
      )}

      {/* Bank details */}
      <Sec title="Bank Details" toggleKey="bankDetails" />
      {show.bankDetails && (
        <>
          <Row label="Account Name"><input style={inp} value={d.accountName} onChange={e => onChange("accountName", e.target.value)} /></Row>
          <Row label="Account No."> <input style={inp} value={d.accountNo}   onChange={e => onChange("accountNo",   e.target.value)} /></Row>
          <Row label="IFSC">        <input style={inp} value={d.ifsc}        onChange={e => onChange("ifsc",        e.target.value)} /></Row>
          <Row label="PAN">         <input style={inp} value={d.pan}         onChange={e => onChange("pan",         e.target.value)} /></Row>
          <Row label="GSTIN (Yours)"><input style={inp} value={d.gstin}      onChange={e => onChange("gstin",       e.target.value)} /></Row>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export function SuperAdminBilling() {
  const [invoices, setInvoices] = useState<StoredInvoice[]>(SEED);
  const [search,   setSearch]   = useState("");
  const [filter,   setFilter]   = useState<InvoiceStatus | "All">("All");

  // Editor state
  const [editorOpen,     setEditorOpen]     = useState(false);
  const [editingId,      setEditingId]      = useState<number | null>(null);
  const [invData,        setInvData]        = useState<InvData>(makeEmpty());
  const [show,           setShow]           = useState<ShowFlags>(defaultShow);
  const [viewingInvoice, setViewingInvoice] = useState<StoredInvoice | null>(null);

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const kpiTotal   = invoices.reduce((s, i) => s + calcTotal(i.data, defaultShow), 0);
  const kpiPaid    = invoices.filter(i => i.data.status === "Paid").reduce((s, i) => s + calcTotal(i.data, defaultShow), 0);
  const kpiPending = invoices.filter(i => i.data.status === "Pending").reduce((s, i) => s + calcTotal(i.data, defaultShow), 0);
  const kpiOverdue = invoices.filter(i => i.data.status === "Overdue").reduce((s, i) => s + calcTotal(i.data, defaultShow), 0);

  const KPIs = [
    { label: "Bills Raised",  value: fmtMoney(kpiTotal),   icon: FileText,    bg: "bg-blue-500/10",  color: "text-blue-500"  },
    { label: "Bills Paid",    value: fmtMoney(kpiPaid),    icon: CheckCircle, bg: "bg-green-500/10", color: "text-green-500" },
    { label: "Bills Pending", value: fmtMoney(kpiPending), icon: Clock,       bg: "bg-amber-500/10", color: "text-amber-500" },
    { label: "Bills Overdue", value: fmtMoney(kpiOverdue), icon: AlertCircle, bg: "bg-red-500/10",   color: "text-red-500"   },
  ];

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = invoices.filter(inv => {
    const q = search.toLowerCase();
    const match = inv.data.billedToName.toLowerCase().includes(q) || inv.data.invoiceNumber.toLowerCase().includes(q);
    return match && (filter === "All" || inv.data.status === filter);
  });

  // ── Open editor ────────────────────────────────────────────────────────────
  const openNew = () => {
    setEditingId(null);
    setInvData(makeEmpty());
    setShow(defaultShow);
    setEditorOpen(true);
  };

  const openEdit = (inv: StoredInvoice) => {
    setEditingId(inv.id);
    setInvData({ ...inv.data });
    setShow(defaultShow);
    setViewingInvoice(null);
    setEditorOpen(true);
  };

  // ── Save ───────────────────────────────────────────────────────────────────
  const saveInvoice = () => {
    if (editingId !== null) {
      setInvoices(prev => prev.map(i => i.id === editingId ? { ...i, data: invData } : i));
    } else {
      const newId = Math.max(0, ...invoices.map(i => i.id)) + 1;
      setInvoices(prev => [{ id: newId, data: invData, created_at: todayISO() }, ...prev]);
    }
    setEditorOpen(false);
  };

  // ── Delete ─────────────────────────────────────────────────────────────────
  const deleteInvoice = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setInvoices(prev => prev.filter(i => i.id !== id));
    if (editingId === id) setEditorOpen(false);
  };

  // ── InvData mutations ──────────────────────────────────────────────────────
  const onChange = <K extends keyof InvData>(k: K, v: InvData[K]) =>
    setInvData(prev => ({ ...prev, [k]: v }));

  const onToggle = (k: keyof ShowFlags) =>
    setShow(prev => ({ ...prev, [k]: !prev[k] }));

  const onChangeItem = (id: number, k: keyof InvItem, v: string | number) =>
    setInvData(prev => ({
      ...prev,
      items: prev.items.map(it => it.id === id
        ? { ...it, [k]: (k === "price" || k === "qty") ? (parseFloat(String(v)) || 0) : v }
        : it
      ),
    }));

  const onAddItem = () => {
    const newId = Math.max(0, ...invData.items.map(i => i.id)) + 1;
    setInvData(prev => ({ ...prev, items: [...prev.items, { id: newId, description: "", subtext: "", note: "", price: 0, qty: 1 }] }));
  };

  const onRemoveItem = (id: number) => {
    if (invData.items.length === 1) return;
    setInvData(prev => ({ ...prev, items: prev.items.filter(i => i.id !== id) }));
  };

  const onLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => onChange("logoUrl", ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handlePrint = (invoiceNumber?: string) => {
    const el = document.getElementById("a4-invoice-preview");
    if (!el) return;
    const w = window.open("", "_blank");
    if (!w) return;
    const num = invoiceNumber ?? invData.invoiceNumber;
    w.document.write(`<!DOCTYPE html><html><head><title>Invoice-${num}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box;color:#111 !important;-webkit-text-fill-color:inherit !important}
        body{width:794px;background:#fff}
        @page{size:A4;margin:0}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body>${el.outerHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 600);
  };

  const sym      = CURRENCIES[invData.currency] || "₹";
  const subtotal = calcSubtotal(invData);
  const gst      = calcGst(invData);
  const total    = calcTotal(invData, show);

  // ─────────────────────────────────────────────────────────────────────────
  // VIEW MODE
  // ─────────────────────────────────────────────────────────────────────────
  if (viewingInvoice && !editorOpen) {
    const vd = viewingInvoice.data;
    const vSym      = CURRENCIES[vd.currency] || "₹";
    const vSubtotal = calcSubtotal(vd);
    const vGst      = calcGst(vd);
    const vTotal    = calcTotal(vd, defaultShow);
    return (
      <div style={{ display: "flex", height: "calc(100vh - 56px)", overflow: "hidden", fontFamily: "'DM Sans','Helvetica Neue',Arial,sans-serif", background: "#f0f0f0" }}>

        {/* Left: Invoice details read-only panel */}
        <div style={{ width: 280, minWidth: 280, background: "#fff", overflowY: "auto", borderRight: "1px solid #e5e5e5", padding: "12px 14px 40px", fontFamily: "'DM Sans','Helvetica Neue',Arial,sans-serif" }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: "#999", marginTop: 8, marginBottom: 12, borderBottom: "1px solid #ebebeb", paddingBottom: 4 }}>Invoice Details</div>

          {[
            { label: "Invoice #",    value: vd.invoiceNumber },
            { label: "Date",         value: vd.invoiceDate },
            { label: "Type",         value: vd.invoiceType },
            { label: "Status",       value: vd.status },
            { label: "Currency",     value: vd.currency },
            { label: "GST Rate",     value: `${vd.gstRate}%` },
          ].map(row => (
            <div key={row.label} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, color: "#999", marginBottom: 2 }}>{row.label}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111" }}>{row.value}</div>
            </div>
          ))}

          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: "#999", marginTop: 16, marginBottom: 12, borderBottom: "1px solid #ebebeb", paddingBottom: 4 }}>Client</div>
          {[
            { label: "Billed To",  value: vd.billedToName },
            { label: "GSTIN",      value: vd.billedToGSTIN || "—" },
            { label: "Address",    value: vd.billedToAddress || "—" },
          ].map(row => (
            <div key={row.label} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, color: "#999", marginBottom: 2 }}>{row.label}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111", whiteSpace: "pre-line" }}>{row.value}</div>
            </div>
          ))}

          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: "#999", marginTop: 16, marginBottom: 12, borderBottom: "1px solid #ebebeb", paddingBottom: 4 }}>Amounts</div>
          {[
            { label: "Subtotal",   value: `${vSym}${vSubtotal.toLocaleString("en-IN")}` },
            { label: `GST ${vd.gstRate}%`, value: `${vSym}${vGst.toLocaleString("en-IN")}` },
            { label: "Grand Total", value: `${vSym}${vTotal.toLocaleString("en-IN")}` },
          ].map(row => (
            <div key={row.label} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, color: "#999", marginBottom: 2 }}>{row.label}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111" }}>{row.value}</div>
            </div>
          ))}
        </div>

        {/* Right: Preview */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* Top action bar */}
          <div style={{ background: "#fff", borderBottom: "1px solid #e5e5e5", padding: "0 20px", height: 50, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={() => setViewingInvoice(null)}
                style={{ display: "flex", alignItems: "center", gap: 5, background: "none", border: "1px solid #ddd", padding: "5px 12px", borderRadius: 4, fontSize: 12, color: "#555", cursor: "pointer" }}
              >
                <ChevronLeft style={{ width: 13, height: 13 }} /> Back
              </button>
              <span style={{ fontSize: 12, color: "#999" }}>
                Viewing #{vd.invoiceNumber}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                onClick={() => handlePrint(vd.invoiceNumber)}
                style={{ background: "#f0f0f0", color: "#111", border: "1px solid #ddd", padding: "6px 12px", fontSize: 11, fontWeight: 700, borderRadius: 4, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}
              >
                <PrintSvgIcon /> Print / PDF
              </button>
              <button
                onClick={() => openEdit(viewingInvoice)}
                style={{ background: "#111", color: "#fff", border: "none", padding: "6px 16px", fontSize: 12, fontWeight: 700, borderRadius: 4, cursor: "pointer" }}
              >
                Edit Invoice
              </button>
            </div>
          </div>

          {/* A4 preview area */}
          <div style={{ flex: 1, overflowY: "auto", background: "#dedede", display: "flex", flexDirection: "column", alignItems: "center", padding: "28px 24px 48px" }}>
            <div style={{ boxShadow: "0 4px 32px rgba(0,0,0,0.22)", background: "#fff" }}>
              <A4Preview d={vd} show={defaultShow} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // EDITOR VIEW
  // ─────────────────────────────────────────────────────────────────────────
  if (editorOpen) {
    return (
      <div style={{ display: "flex", height: "calc(100vh - 56px)", overflow: "hidden", fontFamily: "'DM Sans','Helvetica Neue',Arial,sans-serif", background: "#f0f0f0" }}>

        {/* Left: Settings panel */}
        <SettingsPanel
          d={invData} show={show}
          onChange={onChange} onToggle={onToggle}
          onChangeItem={onChangeItem} onAddItem={onAddItem} onRemoveItem={onRemoveItem}
          onLogoUpload={onLogoUpload}
          isNew={editingId === null}
        />

        {/* Right: Preview */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* Top action bar */}
          <div style={{ background: "#fff", borderBottom: "1px solid #e5e5e5", padding: "0 20px", height: 50, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={() => setEditorOpen(false)}
                style={{ display: "flex", alignItems: "center", gap: 5, background: "none", border: "1px solid #ddd", padding: "5px 12px", borderRadius: 4, fontSize: 12, color: "#555", cursor: "pointer" }}
              >
                <ChevronLeft style={{ width: 13, height: 13 }} /> Back to Billing
              </button>
              <span style={{ fontSize: 12, color: "#999" }}>
                {editingId ? `Editing #${invData.invoiceNumber}` : "New Invoice"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {/* Summary */}
              <div style={{ background: "#f8f8f8", borderRadius: 4, padding: "5px 14px", display: "flex", gap: 16, fontSize: 11 }}>
                <span><span style={{ color: "#888" }}>Subtotal: </span><strong>{sym}{subtotal.toLocaleString("en-IN")}</strong></span>
                <span><span style={{ color: "#888" }}>GST {invData.gstRate}%: </span><strong>{sym}{gst.toLocaleString("en-IN")}</strong></span>
                <span style={{ fontWeight: 800 }}>Total: <strong>{sym}{total.toLocaleString("en-IN")}</strong></span>
              </div>
              <button
                onClick={handlePrint}
                style={{ background: "#f0f0f0", color: "#111", border: "1px solid #ddd", padding: "6px 12px", fontSize: 11, fontWeight: 700, borderRadius: 4, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}
              >
                <PrintSvgIcon /> Print / PDF
              </button>
              <button
                onClick={saveInvoice}
                style={{ background: "#111", color: "#fff", border: "none", padding: "6px 16px", fontSize: 12, fontWeight: 700, borderRadius: 4, cursor: "pointer" }}
              >
                {editingId ? "Update" : "Save Invoice"}
              </button>
            </div>
          </div>

          {/* A4 preview area */}
          <div style={{ flex: 1, overflowY: "auto", background: "#dedede", display: "flex", flexDirection: "column", alignItems: "center", padding: "28px 24px 48px" }}>
            <div style={{ boxShadow: "0 4px 32px rgba(0,0,0,0.22)", background: "#fff" }}>
              <A4Preview d={invData} show={show} />
            </div>
            <div style={{ marginTop: 16, textAlign: "center" }}>
              <button
                onClick={handlePrint}
                style={{ background: "#111", color: "#fff", border: "none", padding: "10px 28px", fontSize: 12, fontWeight: 700, borderRadius: 4, letterSpacing: 1, display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer" }}
              >
                <PrintSvgIcon /> PRINT / SAVE AS PDF
              </button>
              <p style={{ marginTop: 6, fontSize: 10, color: "#999" }}>Browser Print → Save as PDF → A4, No margins</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LIST VIEW
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Billing & Invoices</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Click any invoice to view the A4 preview. Use "Edit Invoice" to make changes.</p>
        </div>
        <Button size="sm" className="gap-1.5 text-xs" onClick={openNew}>
          <Plus className="w-3.5 h-3.5" /> Generate Invoice
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {KPIs.map(k => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${k.bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${k.color}`} />
                </div>
                <div>
                  <p className="text-xl font-bold">{k.value}</p>
                  <p className="text-xs text-muted-foreground">{k.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input placeholder="Search invoices…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 w-52 text-xs" />
        </div>
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-muted-foreground" />
          {(["All","Paid","Pending","Overdue","Draft"] as const).map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${filter===s ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >{s}</button>
          ))}
        </div>
      </div>

      {/* Invoice Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b border-border">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Invoice #</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(inv => (
                  <tr
                    key={inv.id}
                    onClick={() => setViewingInvoice(inv)}
                    className="hover:bg-muted/20 transition-colors group cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-primary">{inv.data.invoiceNumber}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-sm">{inv.data.billedToName || "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{inv.data.invoiceDate}</td>
                    <td className="px-4 py-3 font-semibold text-sm">{fmtMoney(calcTotal(inv.data, defaultShow))}</td>
                    <td className="px-4 py-3">
                      <span className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[inv.data.status]}`}>
                        {STATUS_ICON[inv.data.status]} {inv.data.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={e => { e.stopPropagation(); setViewingInvoice(inv); }}
                          className="p-1 hover:bg-muted rounded" title="View Invoice"
                        >
                          <Printer className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setViewingInvoice(inv); }}
                          className="p-1 hover:bg-muted rounded" title="View Invoice"
                        >
                          <Download className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                        <button
                          onClick={e => deleteInvoice(inv.id, e)}
                          className="p-1 hover:bg-red-50 rounded" title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm">No invoices found.</div>
            )}
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-center text-muted-foreground">
        Click any row to view the invoice preview. Use "Edit Invoice" inside the viewer to make changes.
      </p>
    </div>
  );
}
