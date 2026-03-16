import { useState, useRef } from "react";
import { useOutlet } from "../context/OutletContext";

// ── Icons ─────────────────────────────────────────────────────────────────────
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
const PrintIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

// ── Toggle Switch ─────────────────────────────────────────────────────────────
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div
      onClick={() => onChange(!checked)}
      style={{
        width: 32, height: 18, borderRadius: 9,
        background: checked ? "#22c55e" : "#cbd5e1",
        position: "relative", cursor: "pointer",
        transition: "background 0.2s", flexShrink: 0,
      }}
    >
      <div style={{
        position: "absolute", top: 2,
        left: checked ? 16 : 2,
        width: 14, height: 14, borderRadius: "50%",
        background: "#fff", transition: "left 0.2s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }} />
    </div>
  );
}

// ── Logo ──────────────────────────────────────────────────────────────────────
function TrevaLogo({ name }: { name: string }) {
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
interface InvoiceItem {
  id: number;
  description: string;
  subtext: string;
  note: string;
  price: number;
  qty: number;
}

interface InvoiceData {
  companyName: string;
  website: string;
  email: string;
  phone: string;
  sacCode: string;
  logoUrl: string | null;
  watermarkText: string;
  watermarkSize: number;
  invoiceType: string;
  invoiceNumber: string;
  invoiceDate: string;
  items: InvoiceItem[];
  gstRate: number;
  currency: string;
  billedToName: string;
  billedToGSTIN: string;
  billedToAddress: string;
  paymentToName: string;
  paymentToAddress: string;
  accountName: string;
  accountNo: string;
  ifsc: string;
  pan: string;
  gstin: string;
}

interface ShowFlags {
  website: boolean;
  email: boolean;
  phone: boolean;
  sacCode: boolean;
  watermark: boolean;
  gst: boolean;
  invoiceNumber: boolean;
  invoiceDate: boolean;
  billedTo: boolean;
  billedToGSTIN: boolean;
  billedToAddress: boolean;
  paymentTo: boolean;
  bankDetails: boolean;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const CURRENCIES: Record<string, string> = { INR: "₹", USD: "$", EUR: "€" };
const GST_RATES = [0, 5, 12, 18, 28];

function makeDefaultInvoice(outletName: string, outletPhone: string, outletEmail: string): InvoiceData {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const yyyy = today.getFullYear();
  return {
    companyName: outletName || "TREVA",
    website: "www.treva.in",
    email: outletEmail || "info@treva.in",
    phone: outletPhone || "+91-0000000000",
    sacCode: "998361",
    logoUrl: null,
    watermarkText: outletName || "TREVA",
    watermarkSize: 75,
    invoiceType: "INVOICE",
    invoiceNumber: "INV0001",
    invoiceDate: `${dd}-${mm}-${yyyy}`,
    items: [{ id: 1, description: "Service", subtext: "", note: "", price: 0, qty: 1 }],
    gstRate: 18,
    currency: "INR",
    billedToName: "",
    billedToGSTIN: "",
    billedToAddress: "",
    paymentToName: outletName || "TREVA",
    paymentToAddress: "",
    accountName: outletName || "TREVA",
    accountNo: "",
    ifsc: "",
    pan: "",
    gstin: "",
  };
}

const defaultShow: ShowFlags = {
  website: true, email: true, phone: true, sacCode: true,
  watermark: true, gst: true, invoiceNumber: true, invoiceDate: true,
  billedTo: true, billedToGSTIN: true, billedToAddress: true,
  paymentTo: true, bankDetails: true,
};

// ── Invoice Preview (A4 fixed) ────────────────────────────────────────────────
function InvoicePreview({
  inv, show, sym, subtotal, gstAmount, grandTotal,
}: {
  inv: InvoiceData; show: ShowFlags; sym: string;
  subtotal: number; gstAmount: number; grandTotal: number;
}) {
  return (
    <div
      id="invoice-preview"
      style={{
        fontFamily: "'Helvetica Neue', Arial, sans-serif",
        background: "#fff", width: 794, height: 1123,
        position: "relative", overflow: "hidden",
        boxSizing: "border-box", color: "#111",
      }}
    >
      {/* Watermark */}
      {show.watermark && (inv.watermarkText || inv.logoUrl) && (
        <div style={{
          position: "absolute", top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          userSelect: "none", zIndex: 0, pointerEvents: "none",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          {inv.logoUrl ? (
            <img src={inv.logoUrl} alt="watermark" style={{ width: `${(inv.watermarkSize / 100) * 500}px`, opacity: 0.06, objectFit: "contain" }} />
          ) : (
            <span style={{ fontSize: Math.round(150 * inv.watermarkSize / 100), fontWeight: 900, color: "rgba(0,0,0,0.05)", letterSpacing: 14, whiteSpace: "nowrap" }}>
              {inv.watermarkText}
            </span>
          )}
        </div>
      )}

      {/* Content */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%", padding: "40px 48px", boxSizing: "border-box" }}>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          {inv.logoUrl
            ? <img src={inv.logoUrl} alt="logo" style={{ height: 54, objectFit: "contain" }} />
            : <TrevaLogo name={inv.companyName} />}
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 3, color: "#111", lineHeight: 1 }}>{inv.invoiceType}</div>
            {show.sacCode && (
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#111", marginTop: 5, letterSpacing: 0.5 }}>SAC CODE: {inv.sacCode}</div>
            )}
          </div>
        </div>

        {/* Contact bar */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", alignItems: "center", fontSize: 12, padding: "9px 0", borderTop: "1.5px solid #111", borderBottom: "1.5px solid #111", marginBottom: 14 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-start", visibility: show.website ? "visible" : "hidden" }}>
            <GlobeIcon /> {inv.website}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", visibility: show.email ? "visible" : "hidden" }}>
            <MailIcon /> {inv.email}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end", visibility: show.phone ? "visible" : "hidden" }}>
            <PhoneIcon /> {inv.phone}
          </span>
        </div>

        {/* Invoice # + Date */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 18 }}>
          {show.invoiceNumber && <div>Invoice: <strong>{inv.invoiceNumber}</strong></div>}
          {show.invoiceDate && <div>Invoice Date: <strong>{inv.invoiceDate}</strong></div>}
        </div>

        {/* Table */}
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 0 }}>
          <thead>
            <tr style={{ background: "#111", color: "#fff" }}>
              {[
                { label: "NO.", align: "center" as const, w: "5%" },
                { label: "ITEM DESCRIPTION", align: "left" as const, w: "46%" },
                { label: "PRICE", align: "right" as const, w: "16%" },
                { label: "QTY / HR", align: "right" as const, w: "16%" },
                { label: "SUBTOTAL", align: "right" as const, w: "17%" },
              ].map(({ label, align, w }) => (
                <th key={label} style={{ padding: "11px 10px", textAlign: align, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, width: w }}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inv.items.map((item, idx) => (
              <tr key={item.id} style={{ borderBottom: "1px solid #e8e8e8" }}>
                <td style={{ padding: "14px 10px", textAlign: "center", verticalAlign: "top", fontSize: 14 }}>{idx + 1}</td>
                <td style={{ padding: "14px 10px", verticalAlign: "top" }}>
                  <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.2, color: "#111" }}>{item.description}</div>
                  {item.subtext && <div style={{ fontSize: 11.5, fontWeight: 700, color: "#111", marginTop: 2, lineHeight: 1.3 }}>{item.subtext}</div>}
                  {item.note && <div style={{ fontSize: 10.5, color: "#111", marginTop: 6, lineHeight: 1.5 }}>{item.note}</div>}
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
            <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", fontSize: 14, color: "#111" }}>
              <span>Subtotal</span><span>{sym}{subtotal.toLocaleString("en-IN")}</span>
            </div>
            {show.gst && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", fontSize: 14, fontWeight: 600, color: "#111" }}>
                <span>GST {inv.gstRate}%</span><span>{sym}{gstAmount.toLocaleString("en-IN")}</span>
              </div>
            )}
          </div>
        </div>

        {/* Grand Total bar */}
        <div style={{ background: "#111", color: "#fff", display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "13px 10px", marginBottom: 18, marginLeft: -48, marginRight: -48, paddingLeft: 48, paddingRight: 48 }}>
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}>GRAND TOTAL</span>
          <span style={{ fontSize: 13, fontWeight: 700, marginLeft: 32, letterSpacing: 0.5 }}>{inv.currency}</span>
          <span style={{ fontSize: 18, fontWeight: 700, marginLeft: 20, minWidth: 90, textAlign: "right" }}>{sym}{grandTotal.toLocaleString("en-IN")}</span>
        </div>

        {/* Billed To + Payment To */}
        {(show.billedTo || show.paymentTo) && (
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16, gap: 20 }}>
            {show.billedTo && (
              <div style={{ fontSize: 12 }}>
                <div style={{ color: "#111", marginBottom: 3, fontSize: 11.5 }}>Billed to:</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{inv.billedToName}</div>
                {show.billedToGSTIN && inv.billedToGSTIN && (
                  <div style={{ fontWeight: 700, fontSize: 12, marginTop: 1 }}>GSTIN: {inv.billedToGSTIN}</div>
                )}
                {show.billedToAddress && (
                  <div style={{ color: "#111", marginTop: 3, whiteSpace: "pre-line", fontSize: 11.5, lineHeight: 1.6 }}>{inv.billedToAddress}</div>
                )}
              </div>
            )}
            {show.paymentTo && (
              <div style={{ fontSize: 12, textAlign: "right" }}>
                <div style={{ color: "#111", marginBottom: 3, fontSize: 11.5 }}>Payment to:</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{inv.paymentToName}</div>
                <div style={{ color: "#111", marginTop: 3, whiteSpace: "pre-line", fontSize: 11.5, lineHeight: 1.6 }}>{inv.paymentToAddress}</div>
              </div>
            )}
          </div>
        )}

        {/* Bank Details */}
        {show.bankDetails && (
          <div style={{ borderTop: "1.5px solid #111", paddingTop: 10, fontSize: 12, fontWeight: 700, lineHeight: 1.75, color: "#111" }}>
            <div>Account Name - {inv.accountName}</div>
            <div>Account No. - {inv.accountNo}</div>
            <div>IFSC - {inv.ifsc}</div>
            <div>PAN - {inv.pan}</div>
            <div>GSTIN - {inv.gstin}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function Invoice() {
  const { currentOutlet } = useOutlet();

  const [inv, setInv] = useState<InvoiceData>(() =>
    makeDefaultInvoice(
      currentOutlet?.name ?? "",
      currentOutlet?.phone ?? "",
      currentOutlet?.email ?? "",
    )
  );
  const [show, setShow] = useState<ShowFlags>(defaultShow);
  const previewRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof InvoiceData>(key: K, val: InvoiceData[K]) =>
    setInv(prev => ({ ...prev, [key]: val }));

  const tog = (key: keyof ShowFlags) =>
    setShow(prev => ({ ...prev, [key]: !prev[key] }));

  const setItem = (id: number, key: keyof InvoiceItem, val: string | number) =>
    setInv(prev => ({
      ...prev,
      items: prev.items.map(it =>
        it.id === id
          ? { ...it, [key]: (key === "price" || key === "qty") ? (parseFloat(String(val)) || 0) : val }
          : it
      ),
    }));

  const addItem = () => {
    const newId = Math.max(0, ...inv.items.map(i => i.id)) + 1;
    setInv(prev => ({ ...prev, items: [...prev.items, { id: newId, description: "", subtext: "", note: "", price: 0, qty: 1 }] }));
  };

  const removeItem = (id: number) => {
    if (inv.items.length === 1) return;
    setInv(prev => ({ ...prev, items: prev.items.filter(i => i.id !== id) }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => set("logoUrl", ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handlePrint = () => {
    const el = document.getElementById("invoice-preview");
    if (!el) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Invoice-${inv.invoiceNumber}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box;color:#111 !important;-webkit-text-fill-color:inherit !important}
        a{color:#111 !important;text-decoration:none}
        body{width:794px;background:#fff}
        @page{size:A4;margin:0}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body>${el.outerHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 600);
  };

  const sym = CURRENCIES[inv.currency] || "₹";
  const subtotal = inv.items.reduce((s, i) => s + i.price * i.qty, 0);
  const gstAmount = Math.round(subtotal * inv.gstRate / 100);
  const grandTotal = subtotal + (show.gst ? gstAmount : 0);

  // Editor style helpers
  const inp: React.CSSProperties = {
    width: "100%", border: "1px solid #e0e0e0", borderRadius: 4,
    padding: "5px 9px", fontSize: 12, outline: "none",
    boxSizing: "border-box", background: "#fff", color: "#111",
  };
  const ta: React.CSSProperties = { ...inp, resize: "vertical", minHeight: 54 };

  const Sec = ({ title, toggleKey }: { title: string; toggleKey?: keyof ShowFlags }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: "#999", marginTop: 20, marginBottom: 10, borderBottom: "1px solid #ebebeb", paddingBottom: 5 }}>
      <span>{title}</span>
      {toggleKey && <Toggle checked={show[toggleKey]} onChange={() => tog(toggleKey)} />}
    </div>
  );

  const Row = ({ label, toggleKey, children }: { label: string; toggleKey?: keyof ShowFlags; children: React.ReactNode }) => (
    <div style={{ marginBottom: 9 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
        <label style={{ fontSize: 11, color: "#777" }}>{label}</label>
        {toggleKey && <Toggle checked={show[toggleKey]} onChange={() => tog(toggleKey)} />}
      </div>
      {children}
    </div>
  );

  return (
    <div style={{ fontFamily: "'DM Sans','Helvetica Neue',Arial,sans-serif", display: "flex", height: "calc(100vh - 56px)", overflow: "hidden", background: "#f0f0f0", color: "#111" }}>

      {/* ── Left: Editor Panel ── */}
      <div style={{ width: 300, minWidth: 300, background: "#fff", overflowY: "auto", borderRight: "1px solid #e5e5e5", padding: "14px 16px 40px" }}>

        {/* Action bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #ebebeb" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#111" }}>Invoice Builder</span>
          <button
            onClick={handlePrint}
            style={{ background: "#111", color: "#fff", border: "none", padding: "6px 12px", fontSize: 11, fontWeight: 700, borderRadius: 3, letterSpacing: 0.5, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}
          >
            <PrintIcon /> Print / PDF
          </button>
        </div>

        {/* Branding */}
        <Sec title="Branding" />
        <Row label="Logo Upload">
          <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ fontSize: 11, color: "#555" }} />
          {inv.logoUrl && (
            <div style={{ marginTop: 5, display: "flex", gap: 8, alignItems: "center" }}>
              <img src={inv.logoUrl} alt="logo" style={{ height: 24 }} />
              <button onClick={() => set("logoUrl", null)} style={{ fontSize: 10, color: "#e00", background: "none", border: "none", cursor: "pointer" }}>Remove</button>
            </div>
          )}
        </Row>
        <Row label="Company Name">
          <input style={inp} value={inv.companyName} onChange={e => set("companyName", e.target.value)} />
        </Row>
        <Row label="Watermark Text" toggleKey="watermark">
          <input style={inp} value={inv.watermarkText} onChange={e => set("watermarkText", e.target.value)} placeholder="Company name" />
        </Row>
        {show.watermark && (
          <Row label={`Watermark Size — ${inv.watermarkSize}%`}>
            <div style={{ display: "flex", gap: 6 }}>
              {[25, 50, 75, 100].map(s => (
                <button key={s} onClick={() => set("watermarkSize", s)} style={{ flex: 1, padding: "5px 0", fontSize: 11, fontWeight: 600, border: `1px solid ${inv.watermarkSize === s ? "#111" : "#ddd"}`, background: inv.watermarkSize === s ? "#111" : "#fff", color: inv.watermarkSize === s ? "#fff" : "#555", borderRadius: 3, cursor: "pointer" }}>{s}%</button>
              ))}
            </div>
          </Row>
        )}
        <Row label="Website" toggleKey="website">
          <input style={inp} value={inv.website} onChange={e => set("website", e.target.value)} />
        </Row>
        <Row label="Email" toggleKey="email">
          <input style={inp} value={inv.email} onChange={e => set("email", e.target.value)} />
        </Row>
        <Row label="Phone" toggleKey="phone">
          <input style={inp} value={inv.phone} onChange={e => set("phone", e.target.value)} />
        </Row>
        <Row label="SAC Code" toggleKey="sacCode">
          <input style={inp} value={inv.sacCode} onChange={e => set("sacCode", e.target.value)} />
        </Row>

        {/* Invoice Details */}
        <Sec title="Invoice Details" />
        <Row label="Invoice Type">
          <select style={inp} value={inv.invoiceType} onChange={e => set("invoiceType", e.target.value)}>
            <option>INVOICE</option>
            <option>QUOTATION</option>
            <option>PROFORMA</option>
          </select>
        </Row>
        <Row label="Invoice Number" toggleKey="invoiceNumber">
          <input style={inp} value={inv.invoiceNumber} onChange={e => set("invoiceNumber", e.target.value)} />
        </Row>
        <Row label="Invoice Date" toggleKey="invoiceDate">
          <input style={inp} value={inv.invoiceDate} onChange={e => set("invoiceDate", e.target.value)} placeholder="DD-MM-YYYY" />
        </Row>
        <Row label="Currency">
          <select style={inp} value={inv.currency} onChange={e => set("currency", e.target.value)}>
            <option>INR</option><option>USD</option><option>EUR</option>
          </select>
        </Row>
        <Row label="GST Rate" toggleKey="gst">
          <select style={inp} value={inv.gstRate} onChange={e => set("gstRate", Number(e.target.value))}>
            {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
          </select>
        </Row>

        {/* Line Items */}
        <Sec title="Line Items" />
        {inv.items.map((item, idx) => (
          <div key={item.id} style={{ background: "#f8f8f8", border: "1px solid #e8e8e8", borderRadius: 6, padding: 12, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 11, color: "#444" }}>Item {idx + 1}</span>
              {inv.items.length > 1 && (
                <button onClick={() => removeItem(item.id)} style={{ background: "none", border: "none", color: "#e00", fontSize: 11, cursor: "pointer" }}>✕ Remove</button>
              )}
            </div>
            <Row label="Description">
              <input style={inp} value={item.description} onChange={e => setItem(item.id, "description", e.target.value)} placeholder="e.g. Service Name" />
            </Row>
            <Row label="Sub-label">
              <input style={inp} value={item.subtext} onChange={e => setItem(item.id, "subtext", e.target.value)} placeholder="e.g. March Month" />
            </Row>
            <Row label="Note">
              <textarea style={ta} value={item.note} onChange={e => setItem(item.id, "note", e.target.value)} placeholder="Additional note..." />
            </Row>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <Row label="Price">
                <input style={inp} type="number" value={item.price} onChange={e => setItem(item.id, "price", e.target.value)} />
              </Row>
              <Row label="Qty / Hr">
                <input style={inp} type="number" value={item.qty} onChange={e => setItem(item.id, "qty", e.target.value)} />
              </Row>
            </div>
          </div>
        ))}
        <button onClick={addItem} style={{ width: "100%", border: "1px dashed #bbb", background: "none", padding: "7px", fontSize: 11, borderRadius: 4, color: "#666", marginBottom: 4, cursor: "pointer" }}>
          + Add Item
        </button>

        {/* Billed To */}
        <Sec title="Billed To" toggleKey="billedTo" />
        {show.billedTo && (
          <>
            <Row label="Client Name">
              <input style={inp} value={inv.billedToName} onChange={e => set("billedToName", e.target.value)} />
            </Row>
            <Row label="GSTIN" toggleKey="billedToGSTIN">
              <input style={inp} value={inv.billedToGSTIN} onChange={e => set("billedToGSTIN", e.target.value)} />
            </Row>
            <Row label="Address" toggleKey="billedToAddress">
              <textarea style={ta} value={inv.billedToAddress} onChange={e => set("billedToAddress", e.target.value)} />
            </Row>
          </>
        )}

        {/* Payment To */}
        <Sec title="Payment To" toggleKey="paymentTo" />
        {show.paymentTo && (
          <>
            <Row label="Company Name">
              <input style={inp} value={inv.paymentToName} onChange={e => set("paymentToName", e.target.value)} />
            </Row>
            <Row label="Address">
              <textarea style={ta} value={inv.paymentToAddress} onChange={e => set("paymentToAddress", e.target.value)} />
            </Row>
          </>
        )}

        {/* Bank Details */}
        <Sec title="Bank Details" toggleKey="bankDetails" />
        {show.bankDetails && (
          <>
            <Row label="Account Name">
              <input style={inp} value={inv.accountName} onChange={e => set("accountName", e.target.value)} />
            </Row>
            <Row label="Account No.">
              <input style={inp} value={inv.accountNo} onChange={e => set("accountNo", e.target.value)} />
            </Row>
            <Row label="IFSC">
              <input style={inp} value={inv.ifsc} onChange={e => set("ifsc", e.target.value)} />
            </Row>
            <Row label="PAN">
              <input style={inp} value={inv.pan} onChange={e => set("pan", e.target.value)} />
            </Row>
            <Row label="GSTIN (Yours)">
              <input style={inp} value={inv.gstin} onChange={e => set("gstin", e.target.value)} />
            </Row>
          </>
        )}
      </div>

      {/* ── Right: Preview Area ── */}
      <div style={{ flex: 1, overflowY: "auto", background: "#dedede", display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 24px 40px" }}>

        {/* Summary bar */}
        <div style={{ background: "#fff", borderRadius: 5, padding: "10px 20px", display: "flex", gap: 24, marginBottom: 20, boxShadow: "0 1px 4px rgba(0,0,0,0.1)", fontSize: 12 }}>
          <span><span style={{ color: "#888" }}>Subtotal: </span><strong>{sym}{subtotal.toLocaleString("en-IN")}</strong></span>
          <span><span style={{ color: "#888" }}>GST {inv.gstRate}%: </span><strong>{sym}{gstAmount.toLocaleString("en-IN")}</strong></span>
          <span style={{ fontWeight: 800 }}>Grand Total: <strong>{sym}{grandTotal.toLocaleString("en-IN")}</strong></span>
        </div>

        {/* Invoice sheet */}
        <div ref={previewRef} style={{ boxShadow: "0 4px 28px rgba(0,0,0,0.2)", background: "#fff" }}>
          <InvoicePreview inv={inv} show={show} sym={sym} subtotal={subtotal} gstAmount={gstAmount} grandTotal={grandTotal} />
        </div>

        <div style={{ marginTop: 18, textAlign: "center" }}>
          <button
            onClick={handlePrint}
            style={{ background: "#111", color: "#fff", border: "none", padding: "10px 28px", fontSize: 12, fontWeight: 700, borderRadius: 4, letterSpacing: 1, display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer" }}
          >
            <PrintIcon /> PRINT / SAVE AS PDF
          </button>
          <p style={{ marginTop: 7, fontSize: 10, color: "#999" }}>Browser Print → Save as PDF → A4, No margins</p>
        </div>
      </div>
    </div>
  );
}
