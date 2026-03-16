import { useState } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, UtensilsCrossed, Bell, CalendarCheck, ShoppingCart,
  ClipboardList, Users, UserCheck, Bike, CreditCard, BarChart3,
  Sparkles, Landmark, Package, ChefHat, Settings as SettingsIcon, Search,
  ChevronLeft, ChevronRight, Store, ChevronDown, ChevronUp, User,
  Moon, Sun, Grid3x3, Wallet, Globe, LogOut,
} from "lucide-react";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useStaff, type RolePermissions } from "../context/StaffContext";
import { useAuth } from "../context/AuthContext";

const ROLE_COLORS: Record<string, string> = {
  Admin:     "bg-red-100 text-red-700 border-red-200",
  Manager:   "bg-purple-100 text-purple-700 border-purple-200",
  Captain:   "bg-blue-100 text-blue-700 border-blue-200",
  Steward:   "bg-cyan-100 text-cyan-700 border-cyan-200",
  Cashier:   "bg-green-100 text-green-700 border-green-200",
  Chef:      "bg-orange-100 text-orange-700 border-orange-200",
  Bartender: "bg-violet-100 text-violet-700 border-violet-200",
};

const navigation: any[] = [
  { name: "Dashboard",          href: "/",                   icon: LayoutDashboard,  permKey: "dashboard"      },
  { name: "Menu",               icon: UtensilsCrossed,       permKey: "menu",        children: [
    { name: "Menus",                   href: "/menu"                  },
    { name: "Menu Items",              href: "/menu/items"            },
    { name: "Item Categories",         href: "/menu/categories"       },
    { name: "Modifier Groups",         href: "/menu/modifier-groups"  },
    { name: "Item Modifiers",          href: "/menu/modifiers"        },
  ]},
  { name: "Tables",             href: "/tables",             icon: Grid3x3,          permKey: "tables"         },
  { name: "Waiter Requests",    href: "/waiter-requests",    icon: Bell,             permKey: "waiterRequests" },
  { name: "Reservations",       href: "/reservations",       icon: CalendarCheck,    permKey: "reservations"   },
  { name: "POS",                href: "/pos",                icon: ShoppingCart,     permKey: "pos"            },
  { name: "Orders",             href: "/orders",             icon: ClipboardList,    permKey: "orders"         },
  { name: "Customers",          href: "/crm",                icon: Users,            permKey: "customers"      },
  { name: "Staff",              href: "/staff",              icon: UserCheck,        permKey: "staff"          },
  { name: "Delivery Executive", href: "/delivery",           icon: Bike,             permKey: "delivery"       },
  { name: "Expenses",           icon: Wallet,                permKey: "expenses",    children: [
    { name: "Expense List",            href: "/expenses"              },
    { name: "Expense Categories",      href: "/expenses/categories"   },
  ]},
  { name: "Payments",           icon: CreditCard,            permKey: "payments",    children: [
    { name: "Payment Overview",        href: "/payments"              },
    { name: "Transactions",            href: "/payments/transactions" },
    { name: "Due Payments",            href: "/payments/due"          },
  ]},
  { name: "Reports",            icon: BarChart3,             permKey: "reports",     children: [
    { name: "Sales Report",            href: "/reports"               },
    { name: "Item Report",             href: "/reports/items"         },
    { name: "Category Report",         href: "/reports/categories"    },
    { name: "Delivery App Report",     href: "/reports/delivery"      },
    { name: "Expense Reports",         href: "/reports/expenses"      },
    { name: "POS Machine Report",      href: "/reports/pos-machine"   },
    { name: "Cancelled Order Report",  href: "/reports/cancelled"     },
    { name: "Removed KOT Item Report", href: "/reports/removed-kot"   },
    { name: "Tax Report",              href: "/reports/tax"           },
    { name: "Refund Report",           href: "/reports/refunds"       },
    { name: "Loyalty Reports",         href: "/reports/loyalty"       },
    { name: "Due Payments Received",   href: "/reports/due-payments"  },
  ]},
  { name: "AI Assistant",       href: "/ai-assistant",       icon: Sparkles,         permKey: "aiAssistant"    },
  { name: "Cash Register",      icon: Landmark,              permKey: "cashRegister", children: [
    { name: "Register Dashboard",      href: "/cash-register"               },
    { name: "Cash Register",           href: "/cash-register/manage"        },
    { name: "Reports",                 href: "/cash-register/reports"       },
    { name: "Approvals",               href: "/cash-register/approvals"     },
    { name: "Denominations",           href: "/cash-register/denominations" },
    { name: "Register Settings",       href: "/cash-register/settings"      },
  ]},
  { name: "Inventory",          icon: Package,               permKey: "inventory",   children: [
    { name: "Dashboard",               href: "/inventory"                   },
    { name: "Units",                   href: "/inventory/units"             },
    { name: "Inventory Items",         href: "/inventory/items"             },
    { name: "Inventory Item Categories",href: "/inventory/categories"       },
    { name: "Inventory Stocks",        href: "/inventory/stocks"            },
    { name: "Inventory Movements",     href: "/inventory/movements"         },
    { name: "Recipes",                 href: "/inventory/recipes"           },
    { name: "Batch Recipes",           href: "/inventory/batch-recipes"     },
    { name: "Batch Inventory",         href: "/inventory/batch"             },
    { name: "Purchase Orders",         href: "/inventory/purchase-orders"   },
    { name: "Suppliers",               href: "/inventory/suppliers"         },
    { name: "Reports",                 href: "/inventory/reports"           },
    { name: "Batch Reports",           href: "/inventory/batch-reports"     },
    { name: "Settings",                href: "/inventory/settings"          },
  ]},
  { name: "Kitchens",           icon: ChefHat,               permKey: "kitchens",    children: [
    { name: "Kitchen Settings",        href: "/kitchens/settings"           },
    { name: "All Kitchen KOT",         href: "/kitchens/kot"                },
    { name: "Default Kitchen",         href: "/kitchens/default"            },
  ]},
  { name: "Settings",           href: "/settings",           icon: SettingsIcon,     permKey: "settings"       },
];

export function Layout() {
  const { currentStaff, permissions } = useStaff();
  const { authUser, signOut, userType } = useAuth();
  const navigate = useNavigate();

  const displayName = userType === 'staff'
    ? currentStaff.name
    : (authUser?.user_metadata?.full_name ?? authUser?.email ?? 'Owner');

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups]     = useState(["Tables", "Kitchens"]);
  const [darkMode, setDarkMode]                 = useState(false);
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname === href || location.pathname.startsWith(href + "/");
  };
  const isGroupActive = (item: any) => item.children?.some((c: any) => isActive(c.href)) ?? false;
  const toggleGroup = (name: string) =>
    setExpandedGroups(prev => prev.includes(name) ? prev.filter(g => g !== name) : [...prev, name]);

  const visibleNav = navigation.filter(item =>
    permissions[item.permKey as keyof RolePermissions] === true
  );

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="flex h-screen bg-background">

        {/* ── Sidebar ── */}
        <aside className={`${sidebarCollapsed ? "w-[60px]" : "w-60"} border-r border-sidebar-border bg-sidebar transition-all duration-200 flex flex-col flex-shrink-0`}>
          <div className="h-14 flex items-center justify-between px-3 border-b border-sidebar-border flex-shrink-0">
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
                  <Store className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="font-bold text-sidebar-foreground text-sm">TrevaOS</span>
              </div>
            )}
            <Button variant="ghost" size="icon" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-sidebar-foreground hover:bg-sidebar-accent w-7 h-7 flex-shrink-0 ml-auto">
              {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </Button>
          </div>

          {/* {!sidebarCollapsed && (
            <div className="mx-2 my-2 flex items-center gap-2 p-2 rounded-lg border bg-muted/30 w-[calc(100%-16px)]">
              <Avatar className="w-7 h-7 flex-shrink-0">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">{currentStaff.avatar}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate leading-none mb-1">{currentStaff.name}</p>
                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 ${ROLE_COLORS[currentStaff.role]}`}>
                  {currentStaff.role}
                </Badge>
              </div>
            </div>
          )} */}

          <nav className="flex-1 overflow-y-auto py-1 px-1.5 space-y-0.5">
            {visibleNav.map((item: any) => {
              const Icon = item.icon;
              const hasChildren = !!item.children;
              const groupActive = isGroupActive(item);
              const isExpanded = expandedGroups.includes(item.name);

              if (!hasChildren) {
                const active = item.href ? isActive(item.href) : false;
                return (
                  <Link key={item.name} to={item.href} title={sidebarCollapsed ? item.name : undefined}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors text-sm font-medium
                      ${active ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}>
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {!sidebarCollapsed && <span>{item.name}</span>}
                  </Link>
                );
              }

              return (
                <div key={item.name}>
                  <button onClick={() => !sidebarCollapsed && toggleGroup(item.name)}
                    title={sidebarCollapsed ? item.name : undefined}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors text-sm font-medium
                      ${groupActive ? "text-primary" : "text-sidebar-foreground"} hover:bg-sidebar-accent`}>
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {!sidebarCollapsed && (
                      <>
                        <span className="flex-1 text-left">{item.name}</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
                      </>
                    )}
                  </button>
                  {!sidebarCollapsed && isExpanded && (
                    <div className="ml-4 mt-0.5 border-l border-border pl-2.5 space-y-0.5">
                      {item.children.map((child: any) => {
                        const childActive = isActive(child.href);
                        return (
                          <Link key={child.href} to={child.href}
                            className={`block px-2 py-1.5 rounded-md text-xs transition-colors
                              ${childActive ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}>
                            {child.name}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* ── Main ── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="h-14 border-b border-border bg-card px-4 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3 flex-1">
              <div className="flex items-center gap-1.5 h-8 px-3 rounded-lg border bg-muted/30 text-xs font-medium">
                <Globe className="w-3.5 h-3.5 text-primary" />
                <span>My Restaurant</span>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input type="search" placeholder="Search orders, items, customers..." className="pl-8 h-8 text-sm" />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => setDarkMode(!darkMode)}>
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </Button>
              <Button variant="ghost" size="icon" className="relative w-8 h-8">
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-destructive rounded-full" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 pl-2 pr-3 h-8">
                    <Avatar className="w-7 h-7">
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                        {displayName.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left hidden sm:block">
                      <p className="text-xs font-semibold leading-none">{displayName}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {userType === 'staff' ? currentStaff.role : 'Outlet Owner'}
                      </p>
                    </div>
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem><User className="w-4 h-4 mr-2" />Profile</DropdownMenuItem>
                  {permissions.settings && (
                    <DropdownMenuItem asChild>
                      <Link to="/settings"><SettingsIcon className="w-4 h-4 mr-2" />Settings</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="text-red-600 focus:text-red-600">
                    <LogOut className="w-4 h-4 mr-2" />Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
