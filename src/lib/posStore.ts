// ─────────────────────────────────────────────────────────────────────────────
// posStore.ts  — shared in-memory order + KOT store
//
// Why: POS.tsx fires KOTs; Kitchens.tsx needs to display them live.
//      Dashboard shows KOT counts in real-time.
//      All components import from here so mutations are instantly visible.
//      Data comes entirely from Supabase — no demo seed data.
// ─────────────────────────────────────────────────────────────────────────────

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StoredOrderItem {
  name: string;
  qty: number;
  price: number;
  route: string;
}

export interface StoredTicketRef {
  id: string;
  type: string;
  time: string;
}

export type OrderStatus = "active" | "kot-fired" | "billed" | "paid" | "cancelled";

export interface OrderSession {
  id: string;
  orderNum: number;
  orderType: string;
  tableId: string | null;
  tableName: string | null;
  tableSection: string | null;
  customerName: string | null;
  customerPhone: string | null;
  captainName: string;
  captainRole: string;
  pax: number;
  items: StoredOrderItem[];
  tickets: StoredTicketRef[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: string | null;
  createdAt: string;
  kotFiredAt: string | null;
  billedAt: string | null;
  paidAt: string | null;
}

export interface LiveKOT {
  id: string;
  type: "KOT" | "BOT";
  table: string;
  section: string;
  items: string[];
  status: "pending" | "in-progress" | "preparing" | "ready" | "dispatched";
  priority: boolean;
  startedAt: number;
  targetMinutes: number;
  waiter: string;
  orderId: string;
}

// ── Store — starts empty; populated from Supabase ────────────────────────────

export let orderSeq = 0;
export const ORDER_STORE: OrderSession[] = [];
export const LIVE_KOTS: LiveKOT[] = [];

let kotSeq = 0;
export function nextKotId(type: "KOT" | "BOT"): string {
  kotSeq++;
  return `${type}-${String(kotSeq).padStart(4, "0")}`;
}

// ── Reactive pub/sub ──────────────────────────────────────────────────────────
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeToStore(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyStoreChange(): void {
  listeners.forEach(fn => fn());
}

// ── Mutation helpers ──────────────────────────────────────────────────────────

export function createOrder(partial: Omit<OrderSession, "id" | "orderNum">): OrderSession {
  orderSeq++;
  const order: OrderSession = {
    id: `ORD-${String(orderSeq).padStart(4, "0")}`,
    orderNum: orderSeq,
    ...partial,
  };
  ORDER_STORE.push(order);
  notifyStoreChange();
  return order;
}

export function updateOrder(id: string, updates: Partial<OrderSession>): void {
  const idx = ORDER_STORE.findIndex(o => o.id === id);
  if (idx >= 0) Object.assign(ORDER_STORE[idx], updates);
  notifyStoreChange();
}

export function addLiveKOT(kot: LiveKOT): void {
  LIVE_KOTS.unshift(kot);
  notifyStoreChange();
}

export function updateLiveKOT(id: string, updates: Partial<LiveKOT>): void {
  const idx = LIVE_KOTS.findIndex(k => k.id === id);
  if (idx >= 0) LIVE_KOTS[idx] = { ...LIVE_KOTS[idx], ...updates };
  notifyStoreChange();
}

// ── Selectors ─────────────────────────────────────────────────────────────────

export function getCashierPendingOrders(): OrderSession[] {
  return ORDER_STORE.filter(o => o.status === "billed" || o.status === "kot-fired");
}

export function getPaidOrders(): OrderSession[] {
  return ORDER_STORE.filter(o => o.status === "paid");
}

export function getActiveKOTs(): LiveKOT[] {
  return LIVE_KOTS.filter(k => k.type === "KOT" && k.status !== "dispatched");
}

export function getActiveBOTs(): LiveKOT[] {
  return LIVE_KOTS.filter(k => k.type === "BOT" && k.status !== "dispatched");
}

// ── Dispatch notifications ────────────────────────────────────────────────────
export interface DispatchNotification {
  id: string;
  orderId: string;
  table: string;
  section: string;
  items: string[];
  type: "KOT" | "BOT";
  dispatchedAt: number;
  acknowledged: boolean;
}

export const DISPATCH_NOTIFICATIONS: DispatchNotification[] = [];

export function addDispatchNotification(kot: LiveKOT): void {
  const existing = DISPATCH_NOTIFICATIONS.findIndex(n => n.id === kot.id);
  if (existing >= 0) DISPATCH_NOTIFICATIONS.splice(existing, 1);
  DISPATCH_NOTIFICATIONS.unshift({
    id:           kot.id,
    orderId:      kot.orderId,
    table:        kot.table,
    section:      kot.section,
    items:        kot.items,
    type:         kot.type,
    dispatchedAt: Date.now(),
    acknowledged: false,
  });
  notifyStoreChange();
}

export function acknowledgeNotification(id: string): void {
  const n = DISPATCH_NOTIFICATIONS.find(n => n.id === id);
  if (n) n.acknowledged = true;
  notifyStoreChange();
}

export function allKotsDispatched(orderId: string): boolean {
  const orderKots = LIVE_KOTS.filter(k => k.orderId === orderId);
  if (orderKots.length === 0) return true;
  return orderKots.every(k => k.status === "dispatched");
}
