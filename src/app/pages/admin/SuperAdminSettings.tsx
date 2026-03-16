// SuperAdminSettings — CRM Settings with Supabase persistence

import type { ComponentType } from "react";
import { useState, useEffect, useRef } from "react";
import {
  Settings, Bell, Shield, Globe, CreditCard, Palette,
  ChevronRight, User, Mail, Phone, FileText, Sliders,
  Save, Upload, Eye, Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";
import { Input }  from "../../components/ui/input";
import { Badge }  from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Switch } from "../../components/ui/switch";
import {
  getSettings,
  getCachedSettings,
  saveSettings,
  saveSetting,
} from "../../../lib/crmService";

// ── Types ──────────────────────────────────────────────────────────────────────
type SettingSection = {
  key: string;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
};

const SECTIONS: SettingSection[] = [
  { key: "profile",       title: "Profile & Company",     description: "Manage your company info, logo, and contact details",       icon: User       },
  { key: "notifications", title: "Notification Settings", description: "Configure email, SMS, and in-app notification preferences",  icon: Bell       },
  { key: "security",      title: "Security & Access",     description: "Passwords, 2FA, API keys, and user role management",        icon: Shield     },
  { key: "crm",           title: "CRM Configuration",     description: "Deal stages, lead sources, custom fields and pipelines",    icon: Sliders    },
  { key: "email",         title: "Email & Messaging",     description: "Connect email provider, templates, and bulk email settings",icon: Mail       },
  { key: "phone",         title: "Phone & WhatsApp",      description: "Call logs, WhatsApp integration, and phone settings",       icon: Phone      },
  { key: "invoice",       title: "Invoice Template",      description: "Customize the invoice PDF template sent to clients",        icon: FileText   },
  { key: "billing",       title: "Billing Configuration", description: "Subscription plans, payment methods, and billing cycles",   icon: CreditCard },
  { key: "appearance",    title: "Appearance & Theme",    description: "Dark mode, accent colors, and layout preferences",          icon: Palette    },
  { key: "integrations",  title: "Integrations",          description: "Connect third-party apps: Zapier, Slack, Google, etc.",     icon: Globe      },
];

// ── Default states ─────────────────────────────────────────────────────────────
const DEFAULT_PROFILE = {
  company_name:  "Treva",
  company_email: "info@treva.in",
  company_phone: "+91-7022922526",
  website:       "www.treva.in",
  address:       "",
  city:          "",
  state:         "Karnataka",
  country:       "India",
  gstin:         "29AAACT2727Q1Z1",
  pan:           "",
  logo_url:      "",
};

const DEFAULT_INVOICE = {
  inv_company_name:      "TREVA",
  inv_website:           "www.treva.in",
  inv_email:             "info@treva.in",
  inv_phone:             "+91-7022922526",
  inv_sac_code:          "998361",
  inv_payment_to_name:   "",
  inv_payment_to_address:"",
  inv_account_name:      "",
  inv_account_no:        "",
  inv_ifsc:              "",
  inv_pan:               "",
  inv_gstin:             "29AAACT2727Q1Z1",
  inv_gst_rate:          "18",
  inv_invoice_prefix:    "INV",
  inv_footer_note:       "Thank you for your business!",
  inv_show_logo:         "true",
  inv_show_gst:          "true",
  inv_show_sac:          "true",
};

// Merge Supabase settings map into profile form
function applyToProfile(
  settings: Record<string, string>,
  base: typeof DEFAULT_PROFILE,
): typeof DEFAULT_PROFILE {
  return {
    company_name:  settings.company_name  ?? base.company_name,
    company_email: settings.company_email ?? base.company_email,
    company_phone: settings.company_phone ?? base.company_phone,
    website:       settings.website       ?? base.website,
    address:       settings.address       ?? base.address,
    city:          settings.city          ?? base.city,
    state:         settings.state         ?? base.state,
    country:       settings.country       ?? base.country,
    gstin:         settings.gstin         ?? base.gstin,
    pan:           settings.pan           ?? base.pan,
    logo_url:      settings.logo_url      ?? base.logo_url,
  };
}

function applyToInvoice(
  settings: Record<string, string>,
  base: typeof DEFAULT_INVOICE,
): typeof DEFAULT_INVOICE {
  const result: Record<string, string> = { ...base };
  for (const key of Object.keys(base)) {
    if (settings[key] !== undefined) result[key] = settings[key];
  }
  return result as typeof DEFAULT_INVOICE;
}

export function SuperAdminSettings() {
  const [activeSection,  setActiveSection]  = useState("profile");
  const [saving,         setSaving]         = useState(false);
  const [savedKey,       setSavedKey]       = useState<string | null>(null);

  const [profileForm,    setProfileForm]    = useState(DEFAULT_PROFILE);
  const [invoiceForm,    setInvoiceForm]    = useState(DEFAULT_INVOICE);

  const logoInputRef = useRef<HTMLInputElement>(null);

  // ── Load settings on mount ─────────────────────────────────────────────────
  useEffect(() => {
    // Show cached instantly
    const cached = getCachedSettings();
    if (Object.keys(cached).length) {
      setProfileForm(applyToProfile(cached, DEFAULT_PROFILE));
      setInvoiceForm(applyToInvoice(cached, DEFAULT_INVOICE));
    }
    // Then fetch fresh from Supabase
    getSettings().then(settings => {
      setProfileForm(applyToProfile(settings, DEFAULT_PROFILE));
      setInvoiceForm(applyToInvoice(settings, DEFAULT_INVOICE));
    }).catch(() => {});
  }, []);

  const flashSaved = (key: string) => {
    setSavedKey(key);
    setTimeout(() => setSavedKey(null), 2000);
  };

  // ── Save Profile ───────────────────────────────────────────────────────────
  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await saveSettings({
        company_name:  profileForm.company_name,
        company_email: profileForm.company_email,
        company_phone: profileForm.company_phone,
        website:       profileForm.website,
        address:       profileForm.address,
        city:          profileForm.city,
        state:         profileForm.state,
        country:       profileForm.country,
        gstin:         profileForm.gstin,
        pan:           profileForm.pan,
      });
      flashSaved("profile");
      toast.success("Profile settings saved!");
    } catch {
      toast.error("Failed to save profile settings");
    } finally {
      setSaving(false);
    }
  };

  // ── Save Invoice ───────────────────────────────────────────────────────────
  const handleSaveInvoice = async () => {
    setSaving(true);
    try {
      await saveSettings(invoiceForm as Record<string, string>);
      flashSaved("invoice");
      toast.success("Invoice settings saved!");
    } catch {
      toast.error("Failed to save invoice settings");
    } finally {
      setSaving(false);
    }
  };

  // ── Logo upload ────────────────────────────────────────────────────────────
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setProfileForm(f => ({ ...f, logo_url: dataUrl }));
      try {
        await saveSetting("logo_url", dataUrl);
        toast.success("Logo saved!");
      } catch {
        toast.error("Failed to save logo");
      }
    };
    reader.readAsDataURL(file);
  };

  // ── Invoice preview helper ─────────────────────────────────────────────────
  const showLogo    = invoiceForm.inv_show_logo !== "false";
  const showGst     = invoiceForm.inv_show_gst  !== "false";
  const showSac     = invoiceForm.inv_show_sac  !== "false";
  const gstRate     = parseFloat(invoiceForm.inv_gst_rate || "18") || 18;

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-64 border-r border-border bg-muted/20 flex flex-col flex-shrink-0">
        <div className="px-4 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">Settings</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Configure your CRM</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {SECTIONS.map(s => {
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                onClick={() => setActiveSection(s.key)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-left
                  ${activeSection === s.key
                    ? "bg-primary/10 text-primary font-medium border-l-2 border-primary"
                    : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"}`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1">{s.title}</span>
                <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">

        {/* ── Profile & Company ─────────────────────────────────────────────── */}
        {activeSection === "profile" && (
          <div className="p-8 max-w-2xl space-y-6">
            <div>
              <h2 className="text-lg font-semibold">Profile & Company</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Update your company information used across the CRM.
              </p>
            </div>

            {/* Logo */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Company Logo</label>
              <div className="flex items-center gap-4">
                {profileForm.logo_url ? (
                  <img
                    src={profileForm.logo_url}
                    alt="Company logo"
                    className="w-16 h-16 rounded-xl object-contain border border-border bg-muted/20"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl border border-dashed border-border bg-muted/20 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-muted-foreground opacity-40" />
                  </div>
                )}
                <div>
                  <Button
                    variant="outline" size="sm" className="gap-1.5"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {profileForm.logo_url ? "Change Logo" : "Upload Logo"}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">PNG, JPG — max 2MB</p>
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {([
                { key: "company_name",  label: "Company Name"  },
                { key: "company_email", label: "Company Email" },
                { key: "company_phone", label: "Phone"         },
                { key: "website",       label: "Website"       },
                { key: "address",       label: "Address"       },
                { key: "city",          label: "City"          },
                { key: "state",         label: "State"         },
                { key: "country",       label: "Country"       },
                { key: "gstin",         label: "GSTIN"         },
                { key: "pan",           label: "PAN"           },
              ] as { key: keyof typeof DEFAULT_PROFILE; label: string }[]).map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">{label}</label>
                  <Input
                    className="h-9 text-sm"
                    value={profileForm[key] ?? ""}
                    onChange={e => setProfileForm(f => ({ ...f, [key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

            <Button onClick={handleSaveProfile} className="gap-1.5" disabled={saving}>
              {savedKey === "profile" ? (
                <><Check className="w-4 h-4" /> Saved!</>
              ) : (
                <><Save className="w-4 h-4" /> Save Changes</>
              )}
            </Button>
          </div>
        )}

        {/* ── Invoice Template ──────────────────────────────────────────────── */}
        {activeSection === "invoice" && (
          <div className="p-8 space-y-6 max-w-5xl">
            <div>
              <h2 className="text-lg font-semibold">Invoice Template</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Customize how your invoice PDF looks when sent to clients.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-8">
              {/* Settings panel */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold">Template Settings</h3>
                <div className="space-y-3">
                  {([
                    { key: "inv_company_name",       label: "Company Name"           },
                    { key: "inv_website",             label: "Website"                },
                    { key: "inv_email",               label: "Email"                  },
                    { key: "inv_phone",               label: "Phone"                  },
                    { key: "inv_sac_code",            label: "SAC Code"               },
                    { key: "inv_invoice_prefix",      label: "Invoice Prefix"         },
                    { key: "inv_gst_rate",            label: "GST Rate (%)"           },
                    { key: "inv_payment_to_name",     label: "Payment To Name"        },
                    { key: "inv_payment_to_address",  label: "Payment To Address"     },
                    { key: "inv_account_name",        label: "Account Name"           },
                    { key: "inv_account_no",          label: "Account No"             },
                    { key: "inv_ifsc",                label: "IFSC Code"              },
                    { key: "inv_pan",                 label: "PAN"                    },
                    { key: "inv_gstin",               label: "GSTIN"                  },
                    { key: "inv_footer_note",         label: "Footer Note"            },
                  ] as { key: keyof typeof DEFAULT_INVOICE; label: string }[]).map(({ key, label }) => (
                    <div key={key} className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">{label}</label>
                      <Input
                        className="h-8 text-sm"
                        value={invoiceForm[key] ?? ""}
                        onChange={e => setInvoiceForm(f => ({ ...f, [key]: e.target.value }))}
                      />
                    </div>
                  ))}

                  {/* Boolean toggles */}
                  <div className="space-y-3 pt-1">
                    {([
                      { key: "inv_show_logo", label: "Show Logo"      },
                      { key: "inv_show_gst",  label: "Show GST Line"  },
                      { key: "inv_show_sac",  label: "Show SAC Code"  },
                    ] as { key: keyof typeof DEFAULT_INVOICE; label: string }[]).map(({ key, label }) => (
                      <div key={key} className="flex items-center justify-between">
                        <label className="text-sm">{label}</label>
                        <Switch
                          checked={invoiceForm[key] !== "false"}
                          onCheckedChange={v =>
                            setInvoiceForm(f => ({ ...f, [key]: v ? "true" : "false" }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <Button size="sm" className="gap-1.5 mt-2" onClick={handleSaveInvoice} disabled={saving}>
                    {savedKey === "invoice" ? (
                      <><Check className="w-3.5 h-3.5" /> Saved!</>
                    ) : (
                      <><Save className="w-3.5 h-3.5" /> Save Invoice Settings</>
                    )}
                  </Button>
                </div>
              </div>

              {/* Invoice preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Preview</h3>
                  <Badge variant="outline" className="text-xs gap-1">
                    <Eye className="w-3 h-3" /> Live Preview
                  </Badge>
                </div>
                <div className="border border-border rounded-xl overflow-hidden bg-white text-black shadow-sm text-[11px]">
                  {/* Header */}
                  <div className="px-5 py-4 border-b border-gray-200 flex items-start justify-between gap-2">
                    <div>
                      {showLogo && profileForm.logo_url ? (
                        <img src={profileForm.logo_url} alt="logo" className="h-8 mb-1 object-contain" />
                      ) : showLogo ? (
                        <div className="text-base font-bold tracking-widest uppercase mb-1">
                          {invoiceForm.inv_company_name}
                        </div>
                      ) : null}
                      <div className="text-gray-600 space-y-0.5">
                        <p>{invoiceForm.inv_website}</p>
                        <p>{invoiceForm.inv_email}</p>
                        <p>{invoiceForm.inv_phone}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold uppercase text-gray-800">Invoice</p>
                      {showSac && (
                        <p className="text-gray-500 mt-0.5">SAC: {invoiceForm.inv_sac_code}</p>
                      )}
                    </div>
                  </div>
                  {/* Meta */}
                  <div className="px-5 py-2 flex justify-between text-gray-600 border-b border-gray-100">
                    <span>Invoice: <strong>{invoiceForm.inv_invoice_prefix}-0001</strong></span>
                    <span>Date: <strong>{new Date().toLocaleDateString("en-GB")}</strong></span>
                  </div>
                  {/* Table */}
                  <div className="px-5 py-2">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-800 text-white">
                          <th className="px-2 py-1.5 text-left font-medium">ITEM</th>
                          <th className="px-2 py-1.5 text-right font-medium">PRICE</th>
                          <th className="px-2 py-1.5 text-right font-medium">QTY</th>
                          <th className="px-2 py-1.5 text-right font-medium">TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-gray-100">
                          <td className="px-2 py-2">Performance Marketing</td>
                          <td className="px-2 py-2 text-right">₹10,000</td>
                          <td className="px-2 py-2 text-right">1</td>
                          <td className="px-2 py-2 text-right">₹10,000</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {/* Totals */}
                  <div className="px-5 py-2 space-y-1 text-right">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span><span>₹10,000</span>
                    </div>
                    {showGst && (
                      <div className="flex justify-between text-gray-600">
                        <span>GST {gstRate}%</span>
                        <span>₹{(10000 * gstRate / 100).toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold bg-gray-800 text-white px-3 py-1.5 rounded mt-1">
                      <span>TOTAL</span>
                      <span>₹{(10000 * (1 + gstRate / 100)).toLocaleString()}</span>
                    </div>
                  </div>
                  {/* Payment details */}
                  {(invoiceForm.inv_payment_to_name || invoiceForm.inv_account_no) && (
                    <div className="px-5 py-2 border-t border-gray-100 text-gray-600 space-y-0.5">
                      <p className="font-semibold text-gray-700">Payment To</p>
                      {invoiceForm.inv_payment_to_name    && <p>{invoiceForm.inv_payment_to_name}</p>}
                      {invoiceForm.inv_payment_to_address && <p>{invoiceForm.inv_payment_to_address}</p>}
                      {invoiceForm.inv_account_name       && <p>A/C: {invoiceForm.inv_account_name}</p>}
                      {invoiceForm.inv_account_no         && <p>A/C No: {invoiceForm.inv_account_no}</p>}
                      {invoiceForm.inv_ifsc               && <p>IFSC: {invoiceForm.inv_ifsc}</p>}
                      {invoiceForm.inv_pan                && <p>PAN: {invoiceForm.inv_pan}</p>}
                      {invoiceForm.inv_gstin              && <p>GSTIN: {invoiceForm.inv_gstin}</p>}
                    </div>
                  )}
                  {invoiceForm.inv_footer_note && (
                    <p className="px-5 py-2 text-gray-500 text-center border-t border-gray-100">
                      {invoiceForm.inv_footer_note}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Notification Settings ─────────────────────────────────────────── */}
        {activeSection === "notifications" && (
          <NotifSection onSaved={() => flashSaved("notifications")} savedKey={savedKey} />
        )}

        {/* ── Security & Access ─────────────────────────────────────────────── */}
        {activeSection === "security" && (
          <SecuritySection onSaved={() => flashSaved("security")} savedKey={savedKey} />
        )}

        {/* ── Generic placeholder sections ─────────────────────────────────── */}
        {!["profile", "invoice", "notifications", "security"].includes(activeSection) && (
          <GenericSection activeSection={activeSection} />
        )}
      </div>
    </div>
  );
}

// ── Notification Settings section ─────────────────────────────────────────────
function NotifSection({ onSaved, savedKey }: { onSaved: () => void; savedKey: string | null }) {
  const [settings, setSettings] = useState({
    email_new_contact:   "true",
    email_new_deal:      "true",
    email_invoice_paid:  "true",
    sms_new_deal:        "false",
    sms_overdue_invoice: "true",
    inapp_all:           "true",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const cached = getCachedSettings();
    setSettings(prev => ({
      email_new_contact:   cached.email_new_contact   ?? prev.email_new_contact,
      email_new_deal:      cached.email_new_deal      ?? prev.email_new_deal,
      email_invoice_paid:  cached.email_invoice_paid  ?? prev.email_invoice_paid,
      sms_new_deal:        cached.sms_new_deal        ?? prev.sms_new_deal,
      sms_overdue_invoice: cached.sms_overdue_invoice ?? prev.sms_overdue_invoice,
      inapp_all:           cached.inapp_all           ?? prev.inapp_all,
    }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSettings(settings);
      onSaved();
      toast.success("Notification settings saved!");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const TOGGLES: { key: keyof typeof settings; label: string; group: string }[] = [
    { key: "email_new_contact",   label: "Email on new contact",    group: "Email" },
    { key: "email_new_deal",      label: "Email on new deal",       group: "Email" },
    { key: "email_invoice_paid",  label: "Email on invoice paid",   group: "Email" },
    { key: "sms_new_deal",        label: "SMS on new deal",         group: "SMS"   },
    { key: "sms_overdue_invoice", label: "SMS on overdue invoice",  group: "SMS"   },
    { key: "inapp_all",           label: "In-app notifications",    group: "In-App"},
  ];

  return (
    <div className="p-8 max-w-xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Notification Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure when and how you receive notifications.</p>
      </div>
      <div className="space-y-4">
        {["Email", "SMS", "In-App"].map(group => (
          <div key={group} className="space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{group}</h3>
            {TOGGLES.filter(t => t.group === group).map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between">
                <label className="text-sm">{label}</label>
                <Switch
                  checked={settings[key] !== "false"}
                  onCheckedChange={v => setSettings(s => ({ ...s, [key]: v ? "true" : "false" }))}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
      <Button onClick={handleSave} className="gap-1.5" disabled={saving}>
        {savedKey === "notifications" ? (
          <><Check className="w-4 h-4" /> Saved!</>
        ) : (
          <><Save className="w-4 h-4" /> Save Preferences</>
        )}
      </Button>
    </div>
  );
}

// ── Security section ───────────────────────────────────────────────────────────
function SecuritySection({ onSaved, savedKey }: { onSaved: () => void; savedKey: string | null }) {
  const [form, setForm] = useState({
    two_factor_enabled: "false",
    session_timeout:    "60",
    api_key:            "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const cached = getCachedSettings();
    setForm(prev => ({
      two_factor_enabled: cached.two_factor_enabled ?? prev.two_factor_enabled,
      session_timeout:    cached.session_timeout    ?? prev.session_timeout,
      api_key:            cached.api_key            ?? prev.api_key,
    }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSettings(form);
      onSaved();
      toast.success("Security settings saved!");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Security & Access</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage authentication and access control settings.</p>
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Two-Factor Authentication</p>
            <p className="text-xs text-muted-foreground">Require 2FA for all admin logins</p>
          </div>
          <Switch
            checked={form.two_factor_enabled === "true"}
            onCheckedChange={v => setForm(f => ({ ...f, two_factor_enabled: v ? "true" : "false" }))}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Session Timeout (minutes)</label>
          <Input
            className="h-9 text-sm max-w-[120px]"
            type="number"
            value={form.session_timeout}
            onChange={e => setForm(f => ({ ...f, session_timeout: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">API Key (read-only)</label>
          <Input
            className="h-9 text-sm font-mono"
            value={form.api_key || "sk_live_••••••••••••••••"}
            readOnly
          />
        </div>
      </div>
      <Button onClick={handleSave} className="gap-1.5" disabled={saving}>
        {savedKey === "security" ? (
          <><Check className="w-4 h-4" /> Saved!</>
        ) : (
          <><Save className="w-4 h-4" /> Save Security Settings</>
        )}
      </Button>
    </div>
  );
}

// ── Generic placeholder ────────────────────────────────────────────────────────
function GenericSection({ activeSection }: { activeSection: string }) {
  const section = SECTIONS.find(s => s.key === activeSection);
  if (!section) return null;
  const Icon = section.icon;
  return (
    <div className="p-8 max-w-2xl">
      <div className="space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Icon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
          </div>
        </div>
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground text-center py-12">
            <Settings className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p>
              Configuration options for <strong>{section.title}</strong> will appear here.
            </p>
            <Button className="mt-4" size="sm">Configure</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
