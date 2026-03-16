/**
 * crmService.ts — Centralised CRUD + auto-logging for the Super Admin CRM.
 * Every mutation auto-writes to crm_change_logs and crm_notifications.
 */
import { crmSupabase } from './supabaseCRM';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface CRMContact {
  id?: number;
  first_name: string;
  last_name?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  job_title?: string;
  account_id?: number | null;
  industry?: string;
  source?: string;
  tags?: string[];
  status?: string;
  notes?: string;
  created_at?: string;
  // joined
  account_name?: string;
}

export interface CRMAccount {
  id?: number;
  account_name: string;
  industry?: string;
  website?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  logo_url?: string;
  tags?: string[];
  annual_revenue?: number;
  employees_count?: number;
  business_type?: string;
  notes?: string;
  created_at?: string;
}

export interface CRMDeal {
  id?: number;
  deal_name: string;
  account_id?: number | null;
  contact_id?: number | null;
  value?: number;
  currency?: string;
  stage: string;
  probability?: number;
  expected_close_date?: string;
  source?: string;
  products?: string[];
  notes?: string;
  created_at?: string;
  // joined
  account_name?: string;
  contact_name?: string;
}

export interface CRMDealComment {
  id?: number;
  deal_id: number;
  author_name?: string;
  comment: string;
  created_at?: string;
}

export interface CRMService {
  id?: number;
  account_id: number;
  service_name: string;
  service_type?: string;
  monthly_cost?: number;
  start_date?: string;
  notes?: string;
}

export interface CRMConversation {
  id?: number;
  contact_id?: number | null;
  account_id?: number | null;
  deal_id?: number | null;
  channel: string;
  direction: string;
  subject?: string;
  message?: string;
  status?: string;
  created_at?: string;
  // joined
  contact_name?: string;
  account_name?: string;
}

export interface CRMInvoice {
  id?: number;
  invoice_number: string;
  invoice_prefix?: string;
  serial_number?: number;
  invoice_type: string;
  account_id?: number | null;
  contact_id?: number | null;
  invoice_date: string;
  currency?: string;
  gst_rate?: number;
  status: string;
  company_name?: string;
  company_website?: string;
  company_email?: string;
  company_phone?: string;
  sac_code?: string;
  logo_url?: string | null;
  watermark_text?: string;
  watermark_size?: number;
  billed_to_name?: string;
  billed_to_gstin?: string;
  billed_to_address?: string;
  payment_to_name?: string;
  payment_to_address?: string;
  account_name?: string;
  account_no?: string;
  ifsc?: string;
  pan?: string;
  gstin?: string;
  show_flags?: Record<string, boolean>;
  items?: CRMInvoiceItem[];
  created_at?: string;
}

export interface CRMInvoiceItem {
  id?: number;
  invoice_id?: number;
  description: string;
  subtext?: string;
  note?: string;
  price: number;
  qty: number;
  sort_order?: number;
}

export interface CRMChangeLog {
  id?: number;
  module: string;
  record_id?: number;
  record_name?: string;
  action: string;
  changes?: Record<string, unknown>;
  performed_by?: string;
  created_at?: string;
}

export interface CRMNotification {
  id?: number;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  created_at?: string;
}

export interface CRMSetting {
  setting_key: string;
  setting_value: string | null;
}

export interface CRMSupportTicket {
  id?: number;
  ticket_no: string;
  subject: string;
  description?: string;
  category?: string;
  priority?: string;
  status?: string;
  raised_by?: string;
  contact?: string;
  created_at?: string;
}

// ── Internal log helper ───────────────────────────────────────────────────────
async function log(
  module: string, action: string, record_id?: number,
  record_name?: string, changes?: Record<string, unknown>,
) {
  await crmSupabase.from('crm_change_logs').insert({
    module, action, record_id, record_name, changes, performed_by: 'Super Admin',
  });
  // Also push a notification for key actions
  if (action === 'created' || action === 'deleted') {
    const typeMap: Record<string, string> = { created: 'success', deleted: 'warning' };
    await crmSupabase.from('crm_notifications').insert({
      type: typeMap[action] ?? 'info',
      title: `${module} ${action}`,
      message: `${record_name ?? 'Record'} was ${action} in ${module}.`,
      link: `/superadmin/${module.toLowerCase()}s`,
      read: false,
    });
  }
}

// ── Settings ──────────────────────────────────────────────────────────────────
const SETTINGS_CACHE_KEY = 'crm_settings_cache';

export async function getSettings(): Promise<Record<string, string>> {
  const { data } = await crmSupabase.from('crm_settings').select('setting_key, setting_value');
  const map: Record<string, string> = {};
  (data ?? []).forEach((r: CRMSetting) => { if (r.setting_value) map[r.setting_key] = r.setting_value; });
  // Cache in localStorage for logo persistence
  localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(map));
  return map;
}

export function getCachedSettings(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(SETTINGS_CACHE_KEY) ?? '{}'); }
  catch { return {}; }
}

export async function saveSetting(key: string, value: string) {
  await crmSupabase.from('crm_settings')
    .upsert({ setting_key: key, setting_value: value, updated_at: new Date().toISOString() }, { onConflict: 'setting_key' });
  const cache = getCachedSettings();
  cache[key] = value;
  localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(cache));
}

export async function saveSettings(settings: Record<string, string>) {
  const rows = Object.entries(settings).map(([setting_key, setting_value]) => ({
    setting_key, setting_value, updated_at: new Date().toISOString(),
  }));
  await crmSupabase.from('crm_settings').upsert(rows, { onConflict: 'setting_key' });
  const cache = getCachedSettings();
  Object.assign(cache, settings);
  localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(cache));
  await log('settings', 'updated', undefined, 'Company Settings');
}

// ── Contacts ──────────────────────────────────────────────────────────────────
export async function getContacts(page = 1, pageSize = 10, search = '', status = '') {
  let q = crmSupabase
    .from('crm_contacts')
    .select('*, crm_accounts(account_name)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (search) q = q.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  if (status && status !== 'All') q = q.eq('status', status);
  const { data, count } = await q;
  const contacts = (data ?? []).map((r: CRMContact & { crm_accounts?: { account_name: string } }) => ({
    ...r,
    account_name: r.crm_accounts?.account_name ?? '',
  }));
  return { contacts, total: count ?? 0 };
}

export async function createContact(c: CRMContact) {
  const { data } = await crmSupabase.from('crm_contacts').insert(c).select().single();
  await log('contact', 'created', data?.id, `${c.first_name} ${c.last_name ?? ''}`.trim());
  return data;
}

export async function updateContact(id: number, c: Partial<CRMContact>) {
  const { data } = await crmSupabase.from('crm_contacts').update({ ...c, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  await log('contact', 'updated', id, `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim(), c as Record<string, unknown>);
  return data;
}

export async function deleteContact(id: number, name: string) {
  await crmSupabase.from('crm_contacts').delete().eq('id', id);
  await log('contact', 'deleted', id, name);
}

// ── Accounts ──────────────────────────────────────────────────────────────────
export async function getAccounts(search = '', industry = '') {
  let q = crmSupabase.from('crm_accounts').select('*').order('created_at', { ascending: false });
  if (search) q = q.or(`account_name.ilike.%${search}%,email.ilike.%${search}%`);
  if (industry && industry !== 'All') q = q.eq('industry', industry);
  const { data } = await q;
  return (data ?? []) as CRMAccount[];
}

export async function createAccount(a: CRMAccount) {
  const { data } = await crmSupabase.from('crm_accounts').insert(a).select().single();
  await log('account', 'created', data?.id, a.account_name);
  return data;
}

export async function updateAccount(id: number, a: Partial<CRMAccount>) {
  const { data } = await crmSupabase.from('crm_accounts').update({ ...a, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  await log('account', 'updated', id, a.account_name, a as Record<string, unknown>);
  return data;
}

export async function deleteAccount(id: number, name: string) {
  await crmSupabase.from('crm_accounts').delete().eq('id', id);
  await log('account', 'deleted', id, name);
}

// ── Account Services ──────────────────────────────────────────────────────────
export async function getServices(accountId: number) {
  const { data } = await crmSupabase.from('crm_services').select('*').eq('account_id', accountId).order('created_at', { ascending: false });
  return (data ?? []) as CRMService[];
}

export async function upsertService(s: CRMService) {
  if (s.id) {
    await crmSupabase.from('crm_services').update(s).eq('id', s.id);
  } else {
    await crmSupabase.from('crm_services').insert(s);
  }
}

export async function deleteService(id: number) {
  await crmSupabase.from('crm_services').delete().eq('id', id);
}

// ── Deals ─────────────────────────────────────────────────────────────────────
export async function getDeals() {
  const { data } = await crmSupabase
    .from('crm_deals')
    .select('*, crm_accounts(account_name), crm_contacts(first_name, last_name)')
    .order('created_at', { ascending: false });
  return (data ?? []).map((r: CRMDeal & { crm_accounts?: { account_name: string }; crm_contacts?: { first_name: string; last_name?: string } }) => ({
    ...r,
    account_name: r.crm_accounts?.account_name ?? '',
    contact_name: r.crm_contacts ? `${r.crm_contacts.first_name} ${r.crm_contacts.last_name ?? ''}`.trim() : '',
  }));
}

export async function createDeal(d: CRMDeal) {
  const { data } = await crmSupabase.from('crm_deals').insert(d).select().single();
  await log('deal', 'created', data?.id, d.deal_name);
  return data;
}

export async function updateDeal(id: number, d: Partial<CRMDeal>) {
  const { data } = await crmSupabase.from('crm_deals').update({ ...d, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  if (d.stage) await log('deal', 'status_changed', id, d.deal_name, { stage: d.stage } as Record<string, unknown>);
  else await log('deal', 'updated', id, d.deal_name, d as Record<string, unknown>);
  return data;
}

export async function deleteDeal(id: number, name: string) {
  await crmSupabase.from('crm_deals').delete().eq('id', id);
  await log('deal', 'deleted', id, name);
}

export async function getDealComments(dealId: number) {
  const { data } = await crmSupabase.from('crm_deal_comments').select('*').eq('deal_id', dealId).order('created_at', { ascending: true });
  return (data ?? []) as CRMDealComment[];
}

export async function addDealComment(dealId: number, comment: string, author = 'Super Admin') {
  const { data } = await crmSupabase.from('crm_deal_comments').insert({ deal_id: dealId, comment, author_name: author }).select().single();
  return data as CRMDealComment;
}

// ── Conversations ─────────────────────────────────────────────────────────────
export async function getConversations() {
  const { data } = await crmSupabase
    .from('crm_conversations')
    .select('*, crm_contacts(first_name, last_name), crm_accounts(account_name)')
    .order('created_at', { ascending: false });
  return (data ?? []).map((r: CRMConversation & { crm_contacts?: { first_name: string; last_name?: string }; crm_accounts?: { account_name: string } }) => ({
    ...r,
    contact_name: r.crm_contacts ? `${r.crm_contacts.first_name} ${r.crm_contacts.last_name ?? ''}`.trim() : '',
    account_name: r.crm_accounts?.account_name ?? '',
  }));
}

export async function createConversation(c: CRMConversation) {
  const { data } = await crmSupabase.from('crm_conversations').insert(c).select().single();
  return data;
}

// ── Invoices ──────────────────────────────────────────────────────────────────
export async function getInvoices() {
  const { data } = await crmSupabase.from('crm_invoices')
    .select('*, crm_invoice_items(*)')
    .order('created_at', { ascending: false });
  return (data ?? []) as CRMInvoice[];
}

export async function nextInvoiceNumber(prefix: string, type: 'INVOICE' | 'PROFORMA'): Promise<{ number: string; seq: number }> {
  // Upsert serial counter and increment
  const { data: existing } = await crmSupabase.from('crm_invoice_serials')
    .select('*').eq('prefix', prefix).eq('type', type).single();

  const newSeq = (existing?.last_seq ?? 0) + 1;
  await crmSupabase.from('crm_invoice_serials')
    .upsert({ prefix, type, last_seq: newSeq }, { onConflict: 'prefix,type' });

  const seqStr = String(newSeq).padStart(4, '0');
  const suffix = type === 'PROFORMA' ? 'P' : '';
  return { number: `${prefix}${seqStr}${suffix}`, seq: newSeq };
}

export async function saveInvoice(inv: CRMInvoice, items: CRMInvoiceItem[]) {
  const { items: _, ...invData } = inv;
  if (inv.id) {
    await crmSupabase.from('crm_invoices').update({ ...invData, updated_at: new Date().toISOString() }).eq('id', inv.id);
    await crmSupabase.from('crm_invoice_items').delete().eq('invoice_id', inv.id);
    if (items.length) await crmSupabase.from('crm_invoice_items').insert(items.map((it, i) => ({ ...it, invoice_id: inv.id, sort_order: i })));
    await log('invoice', 'updated', inv.id, inv.invoice_number);
  } else {
    const { data } = await crmSupabase.from('crm_invoices').insert(invData).select().single();
    const newId = data?.id;
    if (newId && items.length) await crmSupabase.from('crm_invoice_items').insert(items.map((it, i) => ({ ...it, invoice_id: newId, sort_order: i })));
    await log('invoice', 'created', newId, inv.invoice_number);
    return { ...data, items };
  }
  return inv;
}

export async function deleteInvoice(id: number, number: string) {
  await crmSupabase.from('crm_invoices').delete().eq('id', id);
  await log('invoice', 'deleted', id, number);
}

// ── Notifications ─────────────────────────────────────────────────────────────
export async function getNotifications() {
  const { data } = await crmSupabase.from('crm_notifications')
    .select('*').order('created_at', { ascending: false }).limit(20);
  return (data ?? []) as CRMNotification[];
}

export async function markNotificationRead(id: number) {
  await crmSupabase.from('crm_notifications').update({ read: true }).eq('id', id);
}

export async function markAllNotificationsRead() {
  await crmSupabase.from('crm_notifications').update({ read: true }).eq('read', false);
}

// ── Change Logs ───────────────────────────────────────────────────────────────
export async function getChangeLogs(module?: string) {
  let q = crmSupabase.from('crm_change_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (module && module !== 'All') q = q.eq('module', module);
  const { data } = await q;
  return (data ?? []) as CRMChangeLog[];
}

export async function deleteChangeLog(id: number) {
  await crmSupabase.from('crm_change_logs').delete().eq('id', id);
}

// ── Support Tickets ───────────────────────────────────────────────────────────
let ticketCounter = 1;
export async function getSupportTickets() {
  const { data } = await crmSupabase.from('crm_support_tickets')
    .select('*').order('created_at', { ascending: false });
  if (data?.length) ticketCounter = Math.max(...data.map((t: CRMSupportTicket) => parseInt(t.ticket_no.replace(/\D/g, '') || '0', 10))) + 1;
  return (data ?? []) as CRMSupportTicket[];
}

export async function createSupportTicket(t: Omit<CRMSupportTicket, 'ticket_no'>) {
  const ticket_no = `TKT${String(ticketCounter++).padStart(4, '0')}`;
  const { data } = await crmSupabase.from('crm_support_tickets').insert({ ...t, ticket_no }).select().single();
  await log('support', 'created', data?.id, ticket_no);
  return data as CRMSupportTicket;
}

export async function updateSupportTicket(id: number, t: Partial<CRMSupportTicket>) {
  await crmSupabase.from('crm_support_tickets').update({ ...t, updated_at: new Date().toISOString() }).eq('id', id);
}
