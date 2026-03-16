// SuperAdminConversations

import type { ReactNode } from "react";
import { useState, useEffect } from "react";
import {
  Mail, Phone, MessageSquare, Search, Plus, Filter,
  ChevronRight, InboxIcon, Send, Clock, CheckCheck,
  Edit2, Trash2, Loader2,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input }  from "../../components/ui/input";
import { Badge }  from "../../components/ui/badge";
import {
  getConversations,
  createConversation,
  type CRMConversation,
} from "../../../lib/crmService";

// ── Types ──────────────────────────────────────────────────────────────────────

type Channel   = "email" | "whatsapp" | "phone";
type Direction = "incoming" | "outgoing";
type ConvStatus = "sent" | "read" | "pending" | "replied";

const CHANNEL_ICONS: Record<Channel, ReactNode> = {
  email:    <Mail          className="w-3.5 h-3.5" />,
  phone:    <Phone         className="w-3.5 h-3.5" />,
  whatsapp: <MessageSquare className="w-3.5 h-3.5" />,
};

const CHANNEL_COLORS: Record<Channel, string> = {
  email:    "bg-blue-100 text-blue-700",
  phone:    "bg-green-100 text-green-700",
  whatsapp: "bg-emerald-100 text-emerald-700",
};

const STATUS_ICONS: Record<ConvStatus, ReactNode> = {
  sent:    <Send       className="w-3 h-3 text-blue-500" />,
  read:    <CheckCheck className="w-3 h-3 text-blue-500" />,
  pending: <Clock      className="w-3 h-3 text-amber-500" />,
  replied: <CheckCheck className="w-3 h-3 text-green-500" />,
};

const STATUS_LABEL: Record<ConvStatus, string> = {
  sent: "Sent", read: "Read", pending: "Awaiting", replied: "Replied",
};

const NAV_GROUPS = [
  {
    title: "Email",
    items: [
      { label: "Awaiting Response", key: "awaiting"  },
      { label: "Team Inbox",        key: "team"      },
      { label: "Inbox",             key: "inbox"     },
      { label: "Sent",              key: "sent"      },
      { label: "Scheduled",         key: "scheduled" },
      { label: "Drafts",            key: "drafts"    },
      { label: "Trash",             key: "trash"     },
      { label: "Email Templates",   key: "templates" },
    ],
  },
  { title: "Phone",    items: [{ label: "Call Logs",  key: "call-logs" }, { label: "Voicemail", key: "voicemail" }] },
  { title: "WhatsApp", items: [{ label: "All Chats",  key: "all-chats" }, { label: "Open",      key: "open"      }] },
];

const ALL_CHANNELS: (Channel | "all")[] = ["all", "email", "whatsapp", "phone"];

const EMPTY_FORM: Omit<CRMConversation, "id" | "created_at" | "contact_name" | "account_name"> = {
  channel: "email", direction: "outgoing",
  subject: "", message: "", status: "sent",
  contact_id: null, account_id: null, deal_id: null,
};

// Helper: resolve channel safely
function toChannel(raw: string | undefined): Channel {
  if (raw === "phone" || raw === "whatsapp") return raw;
  return "email";
}

// Helper: resolve status safely
function toStatus(raw: string | undefined): ConvStatus {
  if (raw === "read" || raw === "pending" || raw === "replied") return raw;
  return "sent";
}

export function SuperAdminTickets() {
  const [conversations, setConversations] = useState<CRMConversation[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [search,        setSearch]        = useState("");
  const [channelFilter, setChannelFilter] = useState<Channel | "all">("all");
  const [selected,      setSelected]      = useState<CRMConversation | null>(null);
  const [showForm,      setShowForm]      = useState(false);
  const [form,          setForm]          = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [contactField,  setContactField]  = useState("");   // freetext contact name stored in subject prefix

  // Load from Supabase on mount
  useEffect(() => {
    (async () => {
      try {
        const data = await getConversations();
        setConversations(data);
        if (data.length) setSelected(data[0]);
      } catch (err) {
        console.error("Failed to load conversations:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = conversations.filter(c => {
    const displayName = c.contact_name || c.subject || "";
    const q = search.toLowerCase();
    const matchSearch =
      displayName.toLowerCase().includes(q) ||
      (c.subject ?? "").toLowerCase().includes(q) ||
      (c.account_name ?? "").toLowerCase().includes(q);
    const matchCh = channelFilter === "all" || toChannel(c.channel) === channelFilter;
    return matchSearch && matchCh;
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      // If a contact name was typed, prepend to subject for traceability
      const subjectVal = contactField.trim()
        ? `[${contactField.trim()}] ${form.subject}`.trim()
        : form.subject;

      const payload: CRMConversation = {
        ...form,
        subject: subjectVal,
      };

      const created = await createConversation(payload);
      if (created) {
        const enriched: CRMConversation = {
          ...created,
          contact_name: contactField.trim() || "",
          account_name: "",
        };
        setConversations(cs => [enriched, ...cs]);
        setSelected(enriched);
      }
      setShowForm(false);
      setContactField("");
      setForm(EMPTY_FORM);
    } catch (err) {
      console.error("Failed to create conversation:", err);
    } finally {
      setSaving(false);
    }
  };

  const deleteConv = (id: number | undefined) => {
    if (!id) return;
    setConversations(cs => cs.filter(c => c.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  return (
    <div className="flex h-full">
      {/* Left sidebar nav */}
      <div className="w-52 border-r border-border bg-muted/20 flex flex-col flex-shrink-0">
        <div className="px-3 py-3 border-b border-border">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Conversations</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {NAV_GROUPS.map(group => (
            <div key={group.title} className="mb-3">
              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">{group.title}</p>
                <ChevronRight className="w-3 h-3 text-muted-foreground" />
              </div>
              {group.items.map(item => (
                <button
                  key={item.key}
                  className="w-full text-left px-5 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </div>

      {/* Conversation list */}
      <div className="w-80 border-r border-border flex flex-col flex-shrink-0">
        <div className="px-3 py-3 border-b border-border space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search conversations…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
          <div className="flex gap-1">
            {ALL_CHANNELS.map(ch => (
              <button
                key={ch}
                onClick={() => setChannelFilter(ch)}
                className={`flex-1 py-1 rounded text-[10px] font-medium capitalize transition-colors
                  ${channelFilter === ch ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-xs text-muted-foreground">No conversations found.</div>
          ) : (
            filtered.map(conv => {
              const ch      = toChannel(conv.channel);
              const st      = toStatus(conv.status);
              const display = conv.contact_name || conv.subject || "—";
              const date    = conv.created_at ? conv.created_at.slice(5, 10) : "";
              return (
                <div
                  key={conv.id}
                  onClick={() => setSelected(conv)}
                  className={`px-3 py-3 cursor-pointer hover:bg-muted/30 transition-colors
                    ${selected?.id === conv.id ? "bg-primary/5 border-l-2 border-l-primary" : ""}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className={`flex-shrink-0 p-1 rounded ${CHANNEL_COLORS[ch]}`}>
                        {CHANNEL_ICONS[ch]}
                      </div>
                      <p className="text-xs font-semibold truncate">{display}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {STATUS_ICONS[st]}
                      <p className="text-[10px] text-muted-foreground">{date}</p>
                    </div>
                  </div>
                  {conv.account_name && (
                    <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{conv.account_name}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1 truncate">{conv.subject}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">{conv.message}</p>
                </div>
              );
            })
          )}
        </div>

        <div className="p-2 border-t border-border">
          <Button
            size="sm"
            className="w-full gap-1.5 text-xs"
            onClick={() => { setForm(EMPTY_FORM); setContactField(""); setShowForm(true); }}
          >
            <Plus className="w-3.5 h-3.5" /> New Conversation
          </Button>
        </div>
      </div>

      {/* Detail view */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selected ? (() => {
          const ch = toChannel(selected.channel);
          const st = toStatus(selected.status);
          const displayContact = selected.contact_name || "—";
          const displayAccount = selected.account_name || "—";
          return (
            <>
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div>
                  <h2 className="font-semibold">{selected.subject || "(No subject)"}</h2>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${CHANNEL_COLORS[ch]}`}>
                      {CHANNEL_ICONS[ch]} {ch}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {displayContact}
                      {selected.account_name ? ` · ${displayAccount}` : ""}
                    </span>
                    <Badge variant="outline" className="text-[10px] h-4 capitalize">{selected.direction}</Badge>
                    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      {STATUS_ICONS[st]} {STATUS_LABEL[st]}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {selected.created_at ? new Date(selected.created_at).toLocaleString() : ""}
                  </span>
                  <button
                    onClick={() => deleteConv(selected.id)}
                    className="p-1.5 hover:bg-red-50 rounded"
                    title="Remove from list"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {/* Conversation details card */}
                <div className="max-w-2xl bg-muted/20 rounded-xl p-5 border border-border">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {displayContact.split(" ").map(n => n[0] ?? "").join("").slice(0, 2).toUpperCase() || "?"}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{displayContact}</p>
                      {selected.account_name && (
                        <p className="text-[10px] text-muted-foreground">{displayAccount}</p>
                      )}
                    </div>
                    <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="capitalize">{selected.direction}</span>
                      <span>·</span>
                      <span className="capitalize">{ch}</span>
                      {selected.contact_id && (
                        <>
                          <span>·</span>
                          <span>Contact ID: {selected.contact_id}</span>
                        </>
                      )}
                      {selected.account_id && (
                        <>
                          <span>·</span>
                          <span>Account ID: {selected.account_id}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                    {selected.message || "(No message content)"}
                  </p>
                </div>

                {/* Reply box */}
                <div className="max-w-2xl mt-4">
                  <textarea
                    placeholder="Type your reply…"
                    className="w-full h-28 rounded-lg border border-border bg-background p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <div className="flex justify-end gap-2 mt-2">
                    <Button variant="outline" size="sm" className="text-xs">Save Draft</Button>
                    <Button size="sm" className="text-xs gap-1.5">
                      <Send className="w-3.5 h-3.5" /> Send Reply
                    </Button>
                  </div>
                </div>
              </div>
            </>
          );
        })() : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <InboxIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Select a conversation</p>
            </div>
          </div>
        )}
      </div>

      {/* New conversation modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold">New Conversation</h2>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Channel */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Channel</label>
                  <select
                    className="w-full h-8 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.channel}
                    onChange={e => setForm(f => ({ ...f, channel: e.target.value }))}
                  >
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>

                {/* Direction */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Direction</label>
                  <select
                    className="w-full h-8 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.direction}
                    onChange={e => setForm(f => ({ ...f, direction: e.target.value }))}
                  >
                    <option value="outgoing">Outgoing</option>
                    <option value="incoming">Incoming</option>
                  </select>
                </div>

                {/* Contact (freetext) */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Contact</label>
                  <Input
                    className="h-8 text-sm"
                    placeholder="Contact name…"
                    value={contactField}
                    onChange={e => setContactField(e.target.value)}
                  />
                </div>

                {/* Status */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Status</label>
                  <select
                    className="w-full h-8 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.status ?? "sent"}
                    onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                  >
                    <option value="sent">Sent</option>
                    <option value="read">Read</option>
                    <option value="pending">Pending</option>
                    <option value="replied">Replied</option>
                  </select>
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Subject</label>
                <Input
                  className="h-8 text-sm"
                  placeholder="Subject…"
                  value={form.subject ?? ""}
                  onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                />
              </div>

              {/* Message */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Message / Content</label>
                <textarea
                  className="w-full h-24 rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                  placeholder="Message content…"
                  value={form.message ?? ""}
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                Save
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
