
import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Search, ChefHat, Wine, Filter, LayoutGrid, List, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useOutlet } from "../context/OutletContext";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Switch } from "../components/ui/switch";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { toast } from "sonner";

// ── Constants ──────────────────────────────────────────────────────────────────

const DIETARY_OPTIONS = [
  { value: "Veg",     label: "Vegetarian 🟢" },
  { value: "Non-veg", label: "Non-Vegetarian 🔴" },
  { value: "Egg",     label: "Egg 🟡" },
  { value: "Vegan",   label: "Vegan 🌱" },
  { value: "Jain",    label: "Jain" },
];

const AVAILABILITY_OPTIONS = ["All Day", "Lunch Only", "Dinner Only", "Seasonal"];
const COURSE_OPTIONS = ["Starter", "Main", "Dessert", "Drinks"];
const KITCHEN_SECTIONS = ["Veg", "Non-Veg", "Tandoor",];

const kotRouteConfig = {
  kitchen: { label: "🔴 Kitchen KOT", bg: "bg-orange-50 text-orange-700 border-orange-200" },
  bar:     { label: "🟣 Bar BOT",     bg: "bg-purple-50 text-purple-700 border-purple-200" },
  both:    { label: "🔴+🟣 Both",     bg: "bg-blue-50 text-blue-700 border-blue-200" },
};

function destinationToKotRoute(dest: string): "kitchen" | "bar" {
  return dest === "BAR" ? "bar" : "kitchen";
}

function dietaryIcon(tag: string): string {
  if (tag === "Veg")   return "🟢";
  if (tag === "Vegan") return "🌱";
  if (tag === "Egg")   return "🟡";
  return "🔴";
}

// ── Types ──────────────────────────────────────────────────────────────────────

type MenuItem = {
  id: number; name: string; categoryId: number | null; categoryName: string;
  description: string; price: number; gst_rate: number;
  dietary_tag: string; kotRoute: "kitchen" | "bar" | "both";
  kitchen_section: string; course_flag: string;
  availability: string; is_active: boolean; is_86d: boolean;
};

type Category = {
  id: number; name: string; destination: string; kotRoute: "kitchen" | "bar";
  sort_order: number; is_active: boolean; itemCount: number;
};

export type ItemFormState = {
  name: string; categoryId: string; description: string;
  price: string; gst_rate: string; dietary_tag: string;
  kotRoute: string; kitchen_section: string; course_flag: string;
  availability: string; is_active: boolean;
};

export type CatFormState = {
  name: string; destination: string; sort_order: string;
};

// ── Change 6: defaultItemForm uses "none" not "" ───────────────────────────────
const defaultItemForm: ItemFormState = {
  name: "", categoryId: "", description: "", price: "", gst_rate: "5",
  dietary_tag: "Veg", kotRoute: "kitchen", kitchen_section: "none",
  course_flag: "none", availability: "All Day", is_active: true,
};

const defaultCatForm: CatFormState = {
  name: "", destination: "KITCHEN", sort_order: "0",
};

// ── Item Form (outside component to prevent cursor-jump remount) ───────────────

function ItemFormFields({
  form,
  categories,
  onChange,
}: {
  form: ItemFormState;
  categories: Category[];
  onChange: (field: keyof ItemFormState, value: string | boolean) => void;
}) {
  return (
    <div className="space-y-4 py-2">
      <div className="grid grid-cols-2 gap-3">

        <div className="space-y-1.5 col-span-2">
          <Label className="text-xs">Item Name *</Label>
          <Input
            placeholder="e.g. Chicken Lollipop"
            value={form.name}
            onChange={e => onChange("name", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Category</Label>
          <Select value={form.categoryId} onValueChange={v => onChange("categoryId", v)}>
            <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
            <SelectContent>
              {categories.map(c => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Dietary Tag</Label>
          <Select value={form.dietary_tag} onValueChange={v => onChange("dietary_tag", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {DIETARY_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Selling Price (₹) *</Label>
          <Input
            type="number"
            placeholder="0.00"
            value={form.price}
            onChange={e => onChange("price", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">GST Rate (%)</Label>
          <Select value={form.gst_rate} onValueChange={v => onChange("gst_rate", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0">0% (Exempt)</SelectItem>
              <SelectItem value="5">5%</SelectItem>
              <SelectItem value="12">12%</SelectItem>
              <SelectItem value="18">18%</SelectItem>
              <SelectItem value="28">28%</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Change 1: Kitchen Section — "none" not "" */}
        <div className="space-y-1.5">
          <Label className="text-xs">Kitchen Section</Label>
          <Select value={form.kitchen_section} onValueChange={v => onChange("kitchen_section", v)}>
            <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {KITCHEN_SECTIONS.map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Change 2: Course — "none" not "" */}
        <div className="space-y-1.5">
          <Label className="text-xs">Course</Label>
          <Select value={form.course_flag} onValueChange={v => onChange("course_flag", v)}>
            <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {COURSE_OPTIONS.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Availability</Label>
          <Select value={form.availability} onValueChange={v => onChange("availability", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {AVAILABILITY_OPTIONS.map(opt => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 col-span-2">
          <Label className="text-xs">Description</Label>
          <Input
            placeholder="Optional description"
            value={form.description}
            onChange={e => onChange("description", e.target.value)}
          />
        </div>
      </div>

      {/* KOT Routing */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold">KOT Routing *</Label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: "kitchen", label: "🔴 Kitchen KOT", desc: "Goes to Kitchen KDS", color: "border-orange-300 bg-orange-50" },
            { value: "bar",     label: "🟣 Bar BOT",     desc: "Goes to Bar KDS",     color: "border-purple-300 bg-purple-50" },
            { value: "both",    label: "🔴+🟣 Both",     desc: "Fires to both",        color: "border-blue-300 bg-blue-50" },
          ].map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange("kotRoute", opt.value)}
              className={`border-2 rounded-lg p-2.5 text-center transition-opacity ${opt.color} ${form.kotRoute === opt.value ? "opacity-100 ring-2 ring-offset-1 ring-current" : "opacity-60"}`}
            >
              <p className="font-semibold text-xs">{opt.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch checked={form.is_active} onCheckedChange={v => onChange("is_active", v)} />
        <Label className="text-sm">Available for ordering</Label>
      </div>
    </div>
  );
}

// ── Category Form ──────────────────────────────────────────────────────────────

function CatFormFields({
  form,
  onChange,
}: {
  form: CatFormState;
  onChange: (field: keyof CatFormState, value: string) => void;
}) {
  return (
    <div className="space-y-3 py-2">
      <div className="space-y-1.5">
        <Label className="text-xs">Category Name *</Label>
        <Input
          placeholder="e.g. Cocktails, Soups, Grills"
          value={form.name}
          onChange={e => onChange("name", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-semibold">KOT Routing *</Label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { value: "KITCHEN", label: "🔴 Kitchen KOT", desc: "Items go to Kitchen KDS", color: "border-orange-300 bg-orange-50" },
            { value: "BAR",     label: "🟣 Bar BOT",     desc: "Items go to Bar KDS",     color: "border-purple-300 bg-purple-50" },
          ].map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange("destination", opt.value)}
              className={`border-2 rounded-lg p-3 text-center transition-opacity ${opt.color} ${form.destination === opt.value ? "opacity-100 ring-2 ring-offset-1 ring-current" : "opacity-60"}`}
            >
              <p className="font-semibold text-xs">{opt.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Display Order</Label>
        <Input
          type="number"
          min={0}
          value={form.sort_order}
          onChange={e => onChange("sort_order", e.target.value)}
        />
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function MenuManagement() {
  const { currentOutlet } = useOutlet();
  const restaurantId = currentOutlet?.id;

  const [menuItems,   setMenuItems]   = useState<MenuItem[]>([]);
  const [categories,  setCategories]  = useState<Category[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState("");
  const [routeFilter, setRouteFilter] = useState("all");
  const [viewMode,    setViewMode]    = useState<"list" | "grid">("list");

  const [showAddItem, setShowAddItem] = useState(false);
  const [itemForm,    setItemForm]    = useState<ItemFormState>({ ...defaultItemForm });
  const [savingItem,  setSavingItem]  = useState(false);

  const [editItem,       setEditItem]       = useState<MenuItem | null>(null);
  const [editItemForm,   setEditItemForm]   = useState<ItemFormState>({ ...defaultItemForm });
  const [savingEditItem, setSavingEditItem] = useState(false);

  const [deleteItemTarget, setDeleteItemTarget] = useState<MenuItem | null>(null);
  const [deletingItem,     setDeletingItem]     = useState(false);

  const [showAddCat, setShowAddCat] = useState(false);
  const [catForm,    setCatForm]    = useState<CatFormState>({ ...defaultCatForm });
  const [savingCat,  setSavingCat]  = useState(false);

  const [editCat,       setEditCat]       = useState<Category | null>(null);
  const [editCatForm,   setEditCatForm]   = useState<CatFormState>({ ...defaultCatForm });
  const [savingEditCat, setSavingEditCat] = useState(false);

  const [deleteCatTarget, setDeleteCatTarget] = useState<Category | null>(null);
  const [deletingCat,     setDeletingCat]     = useState(false);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  async function fetchMenu() {
    if (!restaurantId) { setLoading(false); return; }
    setLoading(true);

    const [{ data: cats }, { data: items }] = await Promise.all([
      supabase
        .from("menu_categories")
        .select("id, name, destination, sort_order, is_active")
        .eq("restaurant_id", restaurantId)
        .order("sort_order"),
      supabase
        .from("menu_items")
        .select("id, name, menu_category_id, description, price, gst_rate, dietary_tag, kot_route, kitchen_section, course_flag, availability, is_active, is_86d")
        .eq("restaurant_id", restaurantId)
        .order("sort_order"),
    ]);

    const mappedCats: Category[] = (cats ?? []).map((c: any) => ({
      id:          c.id,
      name:        c.name,
      destination: c.destination ?? "KITCHEN",
      kotRoute:    destinationToKotRoute(c.destination ?? "KITCHEN"),
      sort_order:  c.sort_order ?? 0,
      is_active:   c.is_active ?? true,
      itemCount:   (items ?? []).filter((i: any) => i.menu_category_id === c.id).length,
    }));

    const mappedItems: MenuItem[] = (items ?? []).map((i: any) => {
      const cat = mappedCats.find(c => c.id === i.menu_category_id);
      return {
        id:              i.id,
        name:            i.name,
        categoryId:      i.menu_category_id ?? null,
        categoryName:    cat?.name ?? "—",
        description:     i.description ?? "",
        price:           i.price ?? 0,
        gst_rate:        i.gst_rate ?? 5,
        dietary_tag:     i.dietary_tag ?? "Veg",
        kotRoute:        (i.kot_route ?? "kitchen") as "kitchen" | "bar" | "both",
        kitchen_section: i.kitchen_section ?? "",
        course_flag:     i.course_flag ?? "",
        availability:    i.availability ?? "All Day",
        is_active:       i.is_active ?? true,
        is_86d:          i.is_86d ?? false,
      };
    });

    setCategories(mappedCats);
    setMenuItems(mappedItems);
    setLoading(false);
  }

  useEffect(() => { fetchMenu(); }, [restaurantId]);

  // ── Item Handlers ──────────────────────────────────────────────────────────

  function handleItemFormChange(field: keyof ItemFormState, value: string | boolean) {
    setItemForm(f => ({ ...f, [field]: value }));
  }

  function handleEditItemFormChange(field: keyof ItemFormState, value: string | boolean) {
    setEditItemForm(f => ({ ...f, [field]: value }));
  }

  // Change 3: save "none" as null
  async function handleAddItem() {
    if (!itemForm.name.trim() || !itemForm.price || !restaurantId) return;
    setSavingItem(true);
    const { error } = await supabase.from("menu_items").insert({
      restaurant_id:    restaurantId,
      name:             itemForm.name.trim(),
      menu_category_id: itemForm.categoryId ? parseInt(itemForm.categoryId) : null,
      description:      itemForm.description || null,
      price:            parseFloat(itemForm.price),
      gst_rate:         parseFloat(itemForm.gst_rate) || 5,
      dietary_tag:      itemForm.dietary_tag || null,
      kot_route:        itemForm.kotRoute,
      kitchen_section:  (itemForm.kitchen_section && itemForm.kitchen_section !== "none") ? itemForm.kitchen_section : null,
      course_flag:      (itemForm.course_flag && itemForm.course_flag !== "none") ? itemForm.course_flag : null,
      availability:     itemForm.availability,
      is_active:        itemForm.is_active,
    });
    setSavingItem(false);
    if (error) { toast.error("Failed to add item: " + error.message); return; }
    toast.success(`"${itemForm.name}" added to menu`);
    setShowAddItem(false);
    setItemForm({ ...defaultItemForm });
    fetchMenu();
  }

  // Change 5: map empty strings to "none" when opening edit
  function openEditItem(item: MenuItem) {
    setEditItem(item);
    setEditItemForm({
      name:            item.name,
      categoryId:      item.categoryId ? String(item.categoryId) : "",
      description:     item.description,
      price:           String(item.price),
      gst_rate:        String(item.gst_rate),
      dietary_tag:     item.dietary_tag,
      kotRoute:        item.kotRoute,
      kitchen_section: item.kitchen_section || "none",
      course_flag:     item.course_flag || "none",
      availability:    item.availability,
      is_active:       item.is_active,
    });
  }

  // Change 4: save "none" as null
  async function handleEditItem() {
    if (!editItem || !editItemForm.name.trim() || !editItemForm.price) return;
    setSavingEditItem(true);
    const { error } = await supabase.from("menu_items").update({
      name:             editItemForm.name.trim(),
      menu_category_id: editItemForm.categoryId ? parseInt(editItemForm.categoryId) : null,
      description:      editItemForm.description || null,
      price:            parseFloat(editItemForm.price),
      gst_rate:         parseFloat(editItemForm.gst_rate) || 5,
      dietary_tag:      editItemForm.dietary_tag || null,
      kot_route:        editItemForm.kotRoute,
      kitchen_section:  (editItemForm.kitchen_section && editItemForm.kitchen_section !== "none") ? editItemForm.kitchen_section : null,
      course_flag:      (editItemForm.course_flag && editItemForm.course_flag !== "none") ? editItemForm.course_flag : null,
      availability:     editItemForm.availability,
      is_active:        editItemForm.is_active,
      updated_at:       new Date().toISOString(),
    }).eq("id", editItem.id);
    setSavingEditItem(false);
    if (error) { toast.error("Failed to update: " + error.message); return; }
    toast.success(`"${editItemForm.name}" updated`);
    setEditItem(null);
    fetchMenu();
  }

  async function handleDeleteItem() {
    if (!deleteItemTarget) return;
    setDeletingItem(true);
    const { error } = await supabase.from("menu_items").delete().eq("id", deleteItemTarget.id);
    setDeletingItem(false);
    if (error) { toast.error("Failed to delete: " + error.message); return; }
    toast.success(`"${deleteItemTarget.name}" deleted`);
    setDeleteItemTarget(null);
    fetchMenu();
  }

  async function handleToggleItem(item: MenuItem, val: boolean) {
    const { error } = await supabase.from("menu_items")
      .update({ is_active: val, updated_at: new Date().toISOString() })
      .eq("id", item.id);
    if (error) { toast.error("Failed to update"); return; }
    setMenuItems(prev => prev.map(i => i.id === item.id ? { ...i, is_active: val } : i));
  }

  // ── Category Handlers ──────────────────────────────────────────────────────

  function handleCatFormChange(field: keyof CatFormState, value: string) {
    setCatForm(f => ({ ...f, [field]: value }));
  }

  function handleEditCatFormChange(field: keyof CatFormState, value: string) {
    setEditCatForm(f => ({ ...f, [field]: value }));
  }

  async function handleAddCategory() {
    if (!catForm.name.trim() || !restaurantId) return;
    setSavingCat(true);
    const { error } = await supabase.from("menu_categories").insert({
      restaurant_id: restaurantId,
      name:          catForm.name.trim(),
      destination:   catForm.destination,
      sort_order:    parseInt(catForm.sort_order) || 0,
    });
    setSavingCat(false);
    if (error) { toast.error("Failed to add category: " + error.message); return; }
    toast.success(`Category "${catForm.name}" added`);
    setShowAddCat(false);
    setCatForm({ ...defaultCatForm });
    fetchMenu();
  }

  function openEditCat(cat: Category) {
    setEditCat(cat);
    setEditCatForm({ name: cat.name, destination: cat.destination, sort_order: String(cat.sort_order) });
  }

  async function handleEditCategory() {
    if (!editCat || !editCatForm.name.trim()) return;
    setSavingEditCat(true);
    const { error } = await supabase.from("menu_categories").update({
      name:        editCatForm.name.trim(),
      destination: editCatForm.destination,
      sort_order:  parseInt(editCatForm.sort_order) || 0,
    }).eq("id", editCat.id);
    setSavingEditCat(false);
    if (error) { toast.error("Failed to update: " + error.message); return; }
    toast.success(`"${editCatForm.name}" updated`);
    setEditCat(null);
    fetchMenu();
  }

  async function handleDeleteCategory() {
    if (!deleteCatTarget) return;
    setDeletingCat(true);
    const { error } = await supabase.from("menu_categories").delete().eq("id", deleteCatTarget.id);
    setDeletingCat(false);
    if (error) { toast.error("Failed to delete: " + error.message); return; }
    toast.success(`"${deleteCatTarget.name}" deleted`);
    setDeleteCatTarget(null);
    fetchMenu();
  }

  async function handleToggleCat(cat: Category, val: boolean) {
    const { error } = await supabase.from("menu_categories").update({ is_active: val }).eq("id", cat.id);
    if (error) { toast.error("Failed to update"); return; }
    setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, is_active: val } : c));
  }

  // ── Filtered ───────────────────────────────────────────────────────────────

  const filtered = menuItems.filter(item => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
                        item.categoryName.toLowerCase().includes(search.toLowerCase());
    const matchRoute = routeFilter === "all" || item.kotRoute === routeFilter;
    return matchSearch && matchRoute;
  });

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Menu Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage items, categories, pricing and KOT routing</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchMenu} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
          <Button variant="outline" size="sm">Import Menu</Button>
          <Button size="sm" className="gap-2" onClick={() => { setItemForm({ ...defaultItemForm }); setShowAddItem(true); }}>
            <Plus className="w-4 h-4" /> Add Item
          </Button>
        </div>
      </div>

      {/* KOT Legend */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 text-xs font-medium">
          <ChefHat className="w-3.5 h-3.5" /> 🔴 KOT → Kitchen KDS
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-purple-200 bg-purple-50 text-purple-700 text-xs font-medium">
          <Wine className="w-3.5 h-3.5" /> 🟣 BOT → Bar KDS
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 text-xs font-medium">
          🔴+🟣 Both — fires to Kitchen AND Bar
        </div>
      </div>

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Menu Items ({loading ? "…" : menuItems.length})</TabsTrigger>
          <TabsTrigger value="categories">Categories ({loading ? "…" : categories.length})</TabsTrigger>
          <TabsTrigger value="modifiers">Modifiers</TabsTrigger>
          <TabsTrigger value="combos">Combos &amp; Offers</TabsTrigger>
        </TabsList>

        {/* ── MENU ITEMS TAB ── */}
        <TabsContent value="items" className="space-y-4 mt-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search items..." className="pl-9 h-9" value={search}
                onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={routeFilter} onValueChange={setRouteFilter}>
              <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Routes</SelectItem>
                <SelectItem value="kitchen">🔴 Kitchen only</SelectItem>
                <SelectItem value="bar">🟣 Bar only</SelectItem>
                <SelectItem value="both">🔴+🟣 Both</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="h-9 gap-1.5">
              <Filter className="w-4 h-4" />Filter
            </Button>
            <div className="flex border rounded-md overflow-hidden h-9">
              <Button variant={viewMode === "list" ? "default" : "ghost"} size="sm" className="rounded-none h-full px-2.5" onClick={() => setViewMode("list")}>
                <List className="w-4 h-4" />
              </Button>
              <Button variant={viewMode === "grid" ? "default" : "ghost"} size="sm" className="rounded-none h-full px-2.5" onClick={() => setViewMode("grid")}>
                <LayoutGrid className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {loading && <p className="text-sm text-muted-foreground py-8 text-center">Loading menu…</p>}

          {!loading && filtered.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">No menu items yet.</p>
              <Button size="sm" className="mt-3" onClick={() => { setItemForm({ ...defaultItemForm }); setShowAddItem(true); }}>
                <Plus className="w-4 h-4 mr-1" /> Add your first item
              </Button>
            </div>
          )}

          {/* LIST VIEW */}
          {!loading && viewMode === "list" && filtered.length > 0 && (
            <Card className="shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Item Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>KOT Route</TableHead>
                      <TableHead>Kitchen Section</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>GST</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(item => {
                      const route = kotRouteConfig[item.kotRoute] ?? kotRouteConfig.kitchen;
                      return (
                        <TableRow key={item.id} className={item.is_86d ? "opacity-50" : ""}>
                          <TableCell>
                            <div className="w-8 h-8 rounded bg-muted flex items-center justify-center text-base">
                              {item.kotRoute === "bar" ? "🍸" : "🍽"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium">{item.name}</p>
                            {item.course_flag && <p className="text-[10px] text-muted-foreground">{item.course_flag}</p>}
                            {item.is_86d && <Badge variant="destructive" className="text-[10px] mt-1">86'd</Badge>}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{item.categoryName}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {dietaryIcon(item.dietary_tag)} {item.dietary_tag}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs ${route.bg}`}>{route.label}</Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {item.kitchen_section || "—"}
                          </TableCell>
                          <TableCell className="font-medium">₹{item.price}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{item.gst_rate}%</TableCell>
                          <TableCell>
                            <Switch checked={item.is_active} onCheckedChange={v => handleToggleItem(item, v)} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex gap-1 justify-end">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditItem(item)}>
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteItemTarget(item)}>
                                <Trash2 className="w-3.5 h-3.5 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* GRID VIEW */}
          {!loading && viewMode === "grid" && filtered.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map(item => {
                const route = kotRouteConfig[item.kotRoute] ?? kotRouteConfig.kitchen;
                return (
                  <Card key={item.id} className={`shadow-sm hover:shadow-md transition-shadow ${item.is_86d ? "opacity-50" : ""}`}>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">{dietaryIcon(item.dietary_tag)}</span>
                            <p className="font-semibold text-sm truncate">{item.name}</p>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.categoryName}</p>
                          {item.kitchen_section && (
                            <p className="text-[10px] text-muted-foreground">{item.kitchen_section}</p>
                          )}
                        </div>
                        <Switch checked={item.is_active} onCheckedChange={v => handleToggleItem(item, v)} />
                      </div>
                      <Badge variant="outline" className={`text-[10px] ${route.bg}`}>{route.label}</Badge>
                      <div className="flex items-center justify-between pt-1 border-t">
                        <span className="font-bold text-sm">₹{item.price}</span>
                        <span className="text-[10px] text-muted-foreground">GST {item.gst_rate}%</span>
                      </div>
                      <div className="flex gap-1 pt-0.5">
                        <Button variant="outline" size="sm" className="flex-1 h-7 text-xs gap-1" onClick={() => openEditItem(item)}>
                          <Edit className="w-3 h-3" />Edit
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteItemTarget(item)}>
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── CATEGORIES TAB ── */}
        <TabsContent value="categories" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">Categories control KOT routing for all items within them.</p>
            <Button size="sm" className="gap-2" onClick={() => { setCatForm({ ...defaultCatForm }); setShowAddCat(true); }}>
              <Plus className="w-4 h-4" />Add Category
            </Button>
          </div>

          {!loading && categories.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">No categories yet.</p>
              <Button size="sm" className="mt-3" onClick={() => { setCatForm({ ...defaultCatForm }); setShowAddCat(true); }}>
                <Plus className="w-4 h-4 mr-1" /> Add your first category
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map(cat => {
              const route = kotRouteConfig[cat.kotRoute] ?? kotRouteConfig.kitchen;
              return (
                <Card key={cat.id} className="shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold text-sm">{cat.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{cat.itemCount} items</p>
                      </div>
                      <Switch checked={cat.is_active} onCheckedChange={v => handleToggleCat(cat, v)} />
                    </div>
                    <Badge variant="outline" className={`text-xs mb-3 ${route.bg}`}>{route.label}</Badge>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => openEditCat(cat)}>
                        <Edit className="w-3 h-3 mr-1" />Edit
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 w-7 p-0" onClick={() => setDeleteCatTarget(cat)}>
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* ── MODIFIERS ── */}
        <TabsContent value="modifiers" className="mt-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Modifiers &amp; Add-ons</CardTitle>
                <Button size="sm" className="gap-1.5"><Plus className="w-4 h-4" />Add Modifier Group</Button>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground text-center py-6">Modifier management coming soon.</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── COMBOS ── */}
        <TabsContent value="combos" className="mt-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Combos &amp; Offers</CardTitle>
                <Button size="sm" className="gap-1.5"><Plus className="w-4 h-4" />Add Combo</Button>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground text-center py-6">Combo management coming soon.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Add Item Dialog ── */}
      <Dialog open={showAddItem} onOpenChange={setShowAddItem}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Menu Item</DialogTitle>
            <DialogDescription>Create a new item and set its KOT routing</DialogDescription>
          </DialogHeader>
          <ItemFormFields form={itemForm} categories={categories} onChange={handleItemFormChange} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddItem(false)}>Cancel</Button>
            <Button onClick={handleAddItem} disabled={savingItem || !itemForm.name.trim() || !itemForm.price}>
              {savingItem ? "Saving…" : "Save Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Item Dialog ── */}
      <Dialog open={!!editItem} onOpenChange={v => { if (!v) setEditItem(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Menu Item</DialogTitle>
            <DialogDescription>Update item details</DialogDescription>
          </DialogHeader>
          <ItemFormFields form={editItemForm} categories={categories} onChange={handleEditItemFormChange} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>Cancel</Button>
            <Button onClick={handleEditItem} disabled={savingEditItem || !editItemForm.name.trim() || !editItemForm.price}>
              {savingEditItem ? "Saving…" : "Update Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Item Confirm ── */}
      <Dialog open={!!deleteItemTarget} onOpenChange={v => { if (!v) setDeleteItemTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Menu Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>"{deleteItemTarget?.name}"</strong>? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItemTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteItem} disabled={deletingItem}>
              {deletingItem ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Category Dialog ── */}
      <Dialog open={showAddCat} onOpenChange={setShowAddCat}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Category</DialogTitle>
            <DialogDescription>Categories group menu items and control KOT routing</DialogDescription>
          </DialogHeader>
          <CatFormFields form={catForm} onChange={handleCatFormChange} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddCat(false)}>Cancel</Button>
            <Button onClick={handleAddCategory} disabled={savingCat || !catForm.name.trim()}>
              {savingCat ? "Saving…" : "Save Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Category Dialog ── */}
      <Dialog open={!!editCat} onOpenChange={v => { if (!v) setEditCat(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
            <DialogDescription>Update category name, routing and display order</DialogDescription>
          </DialogHeader>
          <CatFormFields form={editCatForm} onChange={handleEditCatFormChange} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCat(null)}>Cancel</Button>
            <Button onClick={handleEditCategory} disabled={savingEditCat || !editCatForm.name.trim()}>
              {savingEditCat ? "Saving…" : "Update Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Category Confirm ── */}
      <Dialog open={!!deleteCatTarget} onOpenChange={v => { if (!v) setDeleteCatTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>"{deleteCatTarget?.name}"</strong>?
              Items in this category will become uncategorized.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteCatTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteCategory} disabled={deletingCat}>
              {deletingCat ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}