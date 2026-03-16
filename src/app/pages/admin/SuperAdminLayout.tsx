import { useState, useEffect, useRef } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, Users, Building2, Briefcase, MessageSquare,
  BarChart3, Settings, Bell, ChevronLeft, ChevronRight, Shield,
  Search, Plus, CreditCard, X, Megaphone, CheckCircle,
  AlertCircle, Info, History, LifeBuoy, LogOut, UserCircle,
  ChevronDown, Briefcase as BriefcaseIcon,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import { Input } from "../../components/ui/input";
import { useAuth } from "../../context/AuthContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  type CRMNotification,
} from "../../../lib/crmService";
import { crmSupabase } from "../../../lib/supabaseCRM";

// ── Nav items ──────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { name: "Dashboard",     href: "/superadmin/dashboard",    icon: LayoutDashboard },
  { name: "Contacts",      href: "/superadmin/contacts",     icon: Users           },
  { name: "Accounts",      href: "/superadmin/accounts",     icon: Building2       },
  { name: "Deals",         href: "/superadmin/deals",        icon: Briefcase       },
  { name: "Conversations", href: "/superadmin/conversations",icon: MessageSquare   },
  { name: "Analytics",     href: "/superadmin/analytics",    icon: BarChart3       },
  { name: "Billing",       href: "/superadmin/billing",      icon: CreditCard      },
  { name: "Settings",      href: "/superadmin/settings",     icon: Settings        },
  { name: "Change Logs",   href: "/superadmin/changelogs",   icon: History         },
  { name: "Support",       href: "/superadmin/support",      icon: LifeBuoy        },
];

const ROLES = ["Admin", "Manager", "Sales"] as const;
type Role = (typeof ROLES)[number];

// ── Notification icon ──────────────────────────────────────────────────────────
const NotifIcon = ({ type }: { type: string }) => {
  if (type === "update")  return <Megaphone   className="w-4 h-4 text-blue-400" />;
  if (type === "success") return <CheckCircle  className="w-4 h-4 text-green-400" />;
  if (type === "warning") return <AlertCircle  className="w-4 h-4 text-amber-400" />;
  if (type === "deal")    return <BriefcaseIcon className="w-4 h-4 text-violet-400" />;
  if (type === "contact") return <Users        className="w-4 h-4 text-blue-400" />;
  return                         <Info         className="w-4 h-4 text-slate-400" />;
};

// ── Search result type ─────────────────────────────────────────────────────────
type SearchResult = {
  kind: "contact" | "account";
  id: number;
  label: string;
  sub?: string;
};

export function SuperAdminLayout() {
  const { authUser, signOut } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();

  const [collapsed,      setCollapsed]      = useState(false);
  const [showNotif,      setShowNotif]      = useState(false);
  const [notifications,  setNotifications]  = useState<CRMNotification[]>([]);

  // search
  const [searchQuery,    setSearchQuery]    = useState("");
  const [searchResults,  setSearchResults]  = useState<SearchResult[]>([]);
  const [searchOpen,     setSearchOpen]     = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // role
  const [role, setRole] = useState<Role>(
    () => (localStorage.getItem("crm_role") as Role) ?? "Admin"
  );

  // tutorial
  const [showTutorial, setShowTutorial] = useState<boolean>(
    () => localStorage.getItem("crm_tutorial_done") === null
  );
  const [tutorialStep, setTutorialStep] = useState(0);

  const TUTORIAL_STEPS = [
    "Welcome to Treva CRM! Manage your contacts and accounts here.",
    "Use the nav on the left to navigate between Contacts, Accounts, Deals, and more.",
    "Click the + Add button to quickly create contacts, accounts, or deals.",
  ];

  const handleTutorialNext = () => {
    if (tutorialStep < TUTORIAL_STEPS.length - 1) {
      setTutorialStep(prev => prev + 1);
    } else {
      localStorage.setItem("crm_tutorial_done", "true");
      setShowTutorial(false);
      setTutorialStep(0);
    }
  };

  const handleSkipTutorial = () => {
    localStorage.setItem("crm_tutorial_done", "true");
    setShowTutorial(false);
    setTutorialStep(0);
  };

  const handleRestartTutorial = () => {
    localStorage.removeItem("crm_tutorial_done");
    setTutorialStep(0);
    setShowTutorial(true);
  };

  // ── Load notifications on mount ──────────────────────────────────────────────
  useEffect(() => {
    getNotifications().then(setNotifications).catch(() => {});
  }, []);

  // ── Close search dropdown on outside click ───────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Live search ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (searchQuery.length < 3) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const [{ data: contacts }, { data: accounts }] = await Promise.all([
          crmSupabase
            .from("crm_contacts")
            .select("id, first_name, last_name, email")
            .or(`first_name.ilike.%${searchQuery}%,last_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`)
            .limit(5),
          crmSupabase
            .from("crm_accounts")
            .select("id, account_name, industry")
            .or(`account_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`)
            .limit(5),
        ]);
        const results: SearchResult[] = [
          ...(contacts ?? []).map((c: { id: number; first_name: string; last_name?: string; email?: string }) => ({
            kind: "contact" as const,
            id: c.id,
            label: `${c.first_name} ${c.last_name ?? ""}`.trim(),
            sub: c.email,
          })),
          ...(accounts ?? []).map((a: { id: number; account_name: string; industry?: string }) => ({
            kind: "account" as const,
            id: a.id,
            label: a.account_name,
            sub: a.industry,
          })),
        ];
        setSearchResults(results);
        setSearchOpen(results.length > 0);
      } catch {
        // silently ignore search errors
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isActive = (href: string) =>
    location.pathname === href || location.pathname.startsWith(href + "/");

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleNotifClick = async (n: CRMNotification) => {
    if (!n.read && n.id) {
      await markNotificationRead(n.id);
      setNotifications(prev =>
        prev.map(x => (x.id === n.id ? { ...x, read: true } : x))
      );
    }
    setShowNotif(false);
    if (n.link) navigate(n.link);
  };

  const handleRoleChange = (r: Role) => {
    setRole(r);
    localStorage.setItem("crm_role", r);
  };

  const handleSearchResult = (r: SearchResult) => {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(r.kind === "contact" ? "/superadmin/contacts" : "/superadmin/accounts");
  };

  const grouped = {
    contacts: searchResults.filter(r => r.kind === "contact"),
    accounts: searchResults.filter(r => r.kind === "account"),
  };

  return (
    <div className="flex h-screen bg-background">
      {/* ── Sidebar ──────────────────────────────────────────────────────────── */}
      <aside
        className={`${collapsed ? "w-[60px]" : "w-60"} border-r border-border bg-slate-900
          flex flex-col flex-shrink-0 transition-all duration-200`}
      >
        {/* Brand */}
        <div className="h-14 flex items-center justify-between px-3 border-b border-white/10 flex-shrink-0">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
                <Shield className="w-4 h-4 text-white" />
              </div>
              <div className="text-left">
                <span className="font-bold text-white text-sm">Treva CRM</span>
                <p className="text-[10px] text-slate-400 leading-none">Super Admin</p>
              </div>
            </div>
          )}
          <Button
            variant="ghost" size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="text-slate-400 hover:text-white hover:bg-white/10 w-7 h-7 flex-shrink-0 ml-auto"
          >
            {collapsed
              ? <ChevronRight className="w-3.5 h-3.5" />
              : <ChevronLeft  className="w-3.5 h-3.5" />}
          </Button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {NAV_ITEMS.map(item => {
            const active = isActive(item.href);
            const Icon   = item.icon;
            return (
              <Link
                key={item.href} to={item.href}
                title={collapsed ? item.name : undefined}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors text-sm font-medium
                  ${active
                    ? "bg-primary text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"}`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* ── Main ─────────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-14 border-b border-border bg-card px-4 flex items-center gap-3 flex-shrink-0">
          {/* Search */}
          <div className="relative flex-1 max-w-sm" ref={searchRef}>
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search contacts, accounts…"
              className="pl-8 h-8 text-sm bg-muted/40"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => { if (searchResults.length > 0) setSearchOpen(true); }}
            />
            {searchOpen && (
              <div className="absolute left-0 top-10 w-full bg-card border border-border rounded-xl shadow-xl z-50 max-h-72 overflow-y-auto">
                {grouped.contacts.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">
                      Contacts
                    </div>
                    {grouped.contacts.map(r => (
                      <button
                        key={r.id}
                        onClick={() => handleSearchResult(r)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 text-left"
                      >
                        <Users className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        <span className="flex-1 truncate">{r.label}</span>
                        {r.sub && <span className="text-xs text-muted-foreground truncate max-w-[120px]">{r.sub}</span>}
                      </button>
                    ))}
                  </>
                )}
                {grouped.accounts.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">
                      Accounts
                    </div>
                    {grouped.accounts.map(r => (
                      <button
                        key={r.id}
                        onClick={() => handleSearchResult(r)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 text-left"
                      >
                        <Building2 className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
                        <span className="flex-1 truncate">{r.label}</span>
                        {r.sub && <span className="text-xs text-muted-foreground truncate max-w-[120px]">{r.sub}</span>}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Add dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" className="h-8 gap-1.5 text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5" /> Add
                  <ChevronDown className="w-3 h-3 ml-0.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Quick Add
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/superadmin/contacts?add=1")}>
                  <Users className="w-4 h-4 mr-2 text-blue-400" />
                  Add Contact
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/superadmin/accounts?add=1")}>
                  <Building2 className="w-4 h-4 mr-2 text-violet-400" />
                  Add Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/superadmin/deals?add=1")}>
                  <Briefcase className="w-4 h-4 mr-2 text-amber-400" />
                  Add Deal
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/superadmin/conversations?add=1")}>
                  <MessageSquare className="w-4 h-4 mr-2 text-green-400" />
                  Add Conversation
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="ghost" size="icon"
                className="w-8 h-8 relative"
                onClick={() => setShowNotif(!showNotif)}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-destructive rounded-full text-[9px] text-white flex items-center justify-center font-bold">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {showNotif && (
                <div className="absolute right-0 top-10 w-80 bg-card border border-border rounded-xl shadow-xl z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                    <span className="text-sm font-semibold">Notifications</span>
                    <div className="flex items-center gap-2">
                      <button onClick={handleMarkAllRead} className="text-xs text-primary hover:underline">
                        Mark all read
                      </button>
                      <button onClick={() => setShowNotif(false)}>
                        <X className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center">
                        <Bell className="w-7 h-7 mx-auto mb-2 text-muted-foreground opacity-40" />
                        <p className="text-xs text-muted-foreground">No notifications yet</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={`w-full flex gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/40 text-left
                            ${!n.read ? "bg-primary/5" : ""}`}
                        >
                          <div className="mt-0.5 flex-shrink-0">
                            <NotifIcon type={n.type} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium leading-snug">{n.title}</p>
                            <p className="text-muted-foreground text-xs mt-0.5 leading-snug">{n.message}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {n.created_at
                                ? new Date(n.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
                                : ""}
                            </p>
                          </div>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User dropdown */}
            <div className="pl-2 border-l border-border">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 hover:bg-muted/40 rounded-lg px-2 py-1 transition-colors">
                    <Avatar className="w-7 h-7">
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                        {(authUser?.email ?? "SA").slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden sm:block text-left">
                      <p className="text-xs font-semibold leading-none">{authUser?.email ?? "Super Admin"}</p>
                      <Badge className="mt-0.5 h-4 text-[9px] px-1.5 bg-primary/10 text-primary border-primary/20">
                        {role}
                      </Badge>
                    </div>
                    <ChevronDown className="w-3 h-3 text-muted-foreground hidden sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    {authUser?.email ?? "Super Admin"}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/superadmin/settings")}>
                    <UserCircle className="w-4 h-4 mr-2" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Shield className="w-4 h-4 mr-2" />
                      Switch Role
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {ROLES.map(r => (
                        <DropdownMenuItem
                          key={r}
                          onClick={() => handleRoleChange(r)}
                          className={role === r ? "bg-primary/10 text-primary font-medium" : ""}
                        >
                          {r}
                          {role === r && <CheckCircle className="w-3.5 h-3.5 ml-auto text-primary" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleRestartTutorial}>
                    <Info className="w-4 h-4 mr-2" />
                    Restart Tutorial
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => signOut?.()}
                    className="text-destructive focus:text-destructive"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* ── Tutorial overlay ────────────────────────────────────────────────── */}
      {showTutorial && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 flex flex-col gap-4">
            {/* Step indicator */}
            <div className="flex items-center gap-1.5">
              {TUTORIAL_STEPS.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === tutorialStep ? "flex-1 bg-primary" : "w-6 bg-muted"
                  }`}
                />
              ))}
            </div>

            {/* Step label */}
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Step {tutorialStep + 1} of {TUTORIAL_STEPS.length}
            </p>

            {/* Step content */}
            <p className="text-base font-medium leading-relaxed text-foreground">
              {TUTORIAL_STEPS[tutorialStep]}
            </p>

            {/* Actions */}
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleSkipTutorial}
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
              >
                Skip Tutorial
              </button>
              <Button size="sm" className="h-8 px-5 text-xs font-semibold" onClick={handleTutorialNext}>
                {tutorialStep < TUTORIAL_STEPS.length - 1 ? "Next" : "Get Started"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
