import { useState, useEffect, useCallback } from "react";
import { Users, UserCheck, Clock, Briefcase, Trash2, AlertTriangle, Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "../context/AuthContext";

// ── Types ──────────────────────────────────────────────────────────────────────
// restaurant_users table: id, restaurant_id, user_id, role, created_at
interface StaffMember {
  id: number;
  restaurant_id: number;
  user_id: string;
  role: string;
  created_at: string;
}

interface StaffForm {
  email:    string;
  password: string;
  role:     string;
}

const ROLES = ["Admin", "Manager", "Captain", "Steward", "Cashier", "Chef", "Bartender"];

const BLANK_FORM: StaffForm = { email: "", password: "", role: "Captain" };

function initials(email: string) {
  return email.substring(0, 2).toUpperCase();
}

// ── Component ──────────────────────────────────────────────────────────────────
export function Staff() {
  const { selectedOutletId } = useAuth();

  const [staffList,    setStaffList]    = useState<StaffMember[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [dialogOpen,   setDialogOpen]   = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [deleting,     setDeleting]     = useState(false);
  const [form,         setForm]         = useState<StaffForm>({ ...BLANK_FORM });

  // ── Load staff — only columns that exist in restaurant_users ────────────────
  const loadStaff = useCallback(async () => {
    if (!selectedOutletId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("restaurant_users")
      .select("id, restaurant_id, user_id, role, created_at")
      .eq("restaurant_id", selectedOutletId)
      .order("id");

    if (error) toast.error("Failed to load staff");
    else setStaffList(data ?? []);
    setLoading(false);
  }, [selectedOutletId]);

  useEffect(() => { loadStaff(); }, [loadStaff]);

  // ── Create: call edge function (handles auth user creation) ─────────────────
  const handleSave = async () => {
    if (!form.email.trim()) { toast.error("Email is required"); return; }
    if (form.password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    if (!selectedOutletId) { toast.error("No outlet selected"); return; }
    setSaving(true);

    const { data, error } = await supabase.functions.invoke("create-staff-user", {
      body: {
        email:         form.email.trim().toLowerCase(),
        password:      form.password,
        role:          form.role,
        restaurant_id: selectedOutletId,
      },
    });

    setSaving(false);
    if (error || data?.error) {
      toast.error(data?.error ?? error?.message ?? "Failed to create staff member");
      return;
    }
    toast.success("Staff member added");
    setDialogOpen(false);
    setForm({ ...BLANK_FORM });
    await loadStaff();
  };

  // ── Update role only (only column we can change in restaurant_users) ─────────
  const handleUpdateRole = async (id: number, role: string) => {
    const { error } = await supabase
      .from("restaurant_users")
      .update({ role })
      .eq("id", id);
    if (error) { toast.error("Failed to update role"); return; }
    setStaffList(prev => prev.map(s => s.id === id ? { ...s, role } : s));
    toast.success("Role updated");
  };

  // ── Delete ──────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase
      .from("restaurant_users")
      .delete()
      .eq("id", deleteTarget.id);
    if (error) { toast.error("Failed to remove staff member"); setDeleting(false); return; }
    toast.success("Staff member removed");
    setStaffList(prev => prev.filter(s => s.id !== deleteTarget.id));
    setDeleteTarget(null);
    setDeleting(false);
  };

  const roleCount = new Set(staffList.map(s => s.role)).size;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Staff Management</h1>
          <p className="text-muted-foreground mt-1">Manage staff members and roles</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={loadStaff} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={() => { setForm({ ...BLANK_FORM }); setDialogOpen(true); }}>
            Add Staff Member
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Total Staff",  value: staffList.length,  icon: <Users     className="w-8 h-8 text-primary"    /> },
          { label: "Roles Active", value: roleCount,         icon: <Briefcase className="w-8 h-8 text-blue-500"   /> },
          { label: "Added Today",  value: staffList.filter(s => new Date(s.created_at).toDateString() === new Date().toDateString()).length,
                                          icon: <Clock     className="w-8 h-8 text-amber-500"  /> },
        ].map(c => (
          <Card key={c.label} className="shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{c.label}</p>
                  <p className="text-2xl font-semibold mt-1">{c.value}</p>
                </div>
                {c.icon}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Table */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>All Staff Members</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /><span>Loading…</span>
            </div>
          ) : staffList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <AlertCircle className="w-8 h-8" />
              <p>No staff members found. Add your first staff member.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.map(member => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback>{initials(member.user_id)}</AvatarFallback>
                        </Avatar>
                        <p className="text-xs text-muted-foreground font-mono">{member.user_id}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select value={member.role} onValueChange={v => handleUpdateRole(member.id, v)}>
                        <SelectTrigger className="h-8 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(member.created_at).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline" size="sm"
                        className="text-destructive border-destructive/40 hover:bg-destructive hover:text-white"
                        onClick={() => setDeleteTarget(member)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Add Dialog ─────────────────────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Staff member will be able to log in immediately — no email verification required.
            </p>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Email Address *</Label>
              <Input
                type="email"
                placeholder="staff@yourrestaurant.in"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Password *</Label>
              <Input
                type="password"
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Role *</Label>
              <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Add Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ──────────────────────────────────────────────────────── */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" /> Remove Staff Member
            </DialogTitle>
            <DialogDescription>
              This removes them from this restaurant. Their auth account remains active.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="p-3 rounded-xl border bg-muted/30 text-sm">
              <p className="font-mono text-xs text-muted-foreground">{deleteTarget.user_id}</p>
              <p className="font-medium mt-1">{deleteTarget.role}</p>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Trash2 className="w-4 h-4 mr-1" />}
              Yes, Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
