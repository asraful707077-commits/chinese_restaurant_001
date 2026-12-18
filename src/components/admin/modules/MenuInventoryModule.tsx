import { AlertTriangle, PackagePlus, Plus, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney } from '../../../lib/exportUtils';
import type { Dish, Ingredient, StockMovement, Supplier } from '../../../types';
import { ExportButtons, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

export function MenuInventoryModule({
  view,
  menu,
  categories,
  ingredients,
  suppliers,
  stockMovements,
  currency,
  dark,
  onReload,
}: {
  view:
    | 'menu-all'
    | 'menu-add'
    | 'menu-categories'
    | 'menu-ingredients'
    | 'menu-variations'
    | 'menu-addons'
    | 'menu-inventory'
    | 'menu-availability';
  menu: Dish[];
  categories: string[];
  ingredients: Ingredient[];
  suppliers: Supplier[];
  stockMovements: StockMovement[];
  currency: string;
  dark: boolean;
  onReload: () => Promise<void>;
}) {
  const cls = getAdminClasses(dark);
  const [search, setSearch] = useState('');
  const [newCat, setNewCat] = useState('');
  const [feedback, setFeedback] = useState('');
  const [uploading, setUploading] = useState(false);

  const [dishForm, setDishForm] = useState({
    id: '',
    name: '',
    chineseName: '',
    category: categories[0] ?? 'Signature Starters',
    description: '',
    ingredients: '',
    price: 24,
    costPrice: 7.5,
    prepMinutes: 15,
    spiceLevel: 0,
    visualTone: 'celadon' as Dish['visualTone'],
    image: '',
    featured: false,
    chefSpecial: false,
    popular: false,
    available: true,
  });

  const [newIng, setNewIng] = useState({
    name: '',
    sku: '',
    category: 'Proteins',
    unit: 'kg',
    stockQty: 10,
    reorderLevel: 4,
    unitCost: 12,
    autoDisableDish: true,
    linkedDishId: '',
  });

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const res = await apiRequest<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          auth: 'admin',
          body: JSON.stringify({ dataUrl: reader.result, category: 'Dishes', alt: dishForm.name || file.name }),
        });
        setDishForm((f) => ({ ...f, image: res.url }));
        flash('Image uploaded and saved to Media Library.');
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Upload failed.');
      setUploading(false);
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: dishForm.name,
      chineseName: dishForm.chineseName,
      category: dishForm.category,
      description: dishForm.description,
      ingredients: dishForm.ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      price: Number(dishForm.price),
      costPrice: Number(dishForm.costPrice),
      prepMinutes: Number(dishForm.prepMinutes),
      spiceLevel: Number(dishForm.spiceLevel),
      visualTone: dishForm.visualTone,
      image: dishForm.image || undefined,
      featured: dishForm.featured,
      chefSpecial: dishForm.chefSpecial,
      popular: dishForm.popular,
      available: dishForm.available,
    };
    if (dishForm.id) {
      await apiRequest(`/api/admin/menu/${dishForm.id}`, {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify(payload),
      });
      flash(`Updated "${dishForm.name}".`);
    } else {
      await apiRequest('/api/admin/menu', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(payload),
      });
      flash(`Added "${dishForm.name}" to the live menu.`);
    }
    setDishForm({
      id: '',
      name: '',
      chineseName: '',
      category: categories[0] ?? 'Signature Starters',
      description: '',
      ingredients: '',
      price: 24,
      costPrice: 7.5,
      prepMinutes: 15,
      spiceLevel: 0,
      visualTone: 'celadon',
      image: '',
      featured: false,
      chefSpecial: false,
      popular: false,
      available: true,
    });
    await onReload();
  };

  const handleToggleDish = async (dish: Dish, field: 'available' | 'featured' | 'chefSpecial' | 'popular') => {
    await apiRequest(`/api/admin/menu/${dish.id}`, {
      method: 'PUT',
      auth: 'admin',
      body: JSON.stringify({ [field]: !dish[field] }),
    });
    await onReload();
  };

  const handleDeleteDish = async (id: string) => {
    await apiRequest(`/api/admin/menu/${id}`, { method: 'DELETE', auth: 'admin' });
    flash('Dish removed from menu.');
    await onReload();
  };

  const handleAdjustStock = async (id: string, type: 'restock' | 'usage' | 'waste', qtyDelta: number) => {
    const res = await apiRequest<{ dishChanges: string[] }>(`/api/admin/ingredients/${id}/adjust`, {
      method: 'POST',
      auth: 'admin',
      body: JSON.stringify({ type, qtyDelta, note: `Quick ${type} from admin console` }),
    });
    flash(res.dishChanges?.length ? res.dishChanges.join(' · ') : 'Inventory updated.');
    await onReload();
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIng.name.trim()) return;
    await apiRequest('/api/admin/ingredients', {
      method: 'POST',
      auth: 'admin',
      body: JSON.stringify({
        ...newIng,
        linkedDishIds: newIng.linkedDishId ? [newIng.linkedDishId] : [],
      }),
    });
    setNewIng({ name: '', sku: '', category: 'Proteins', unit: 'kg', stockQty: 10, reorderLevel: 4, unitCost: 12, autoDisableDish: true, linkedDishId: '' });
    flash('Ingredient added to inventory ledger.');
    await onReload();
  };

  // CATEGORIES VIEW
  if (view === 'menu-categories') {
    return (
      <div className="space-y-6">
        <ModuleHeader title="Menu Categories" description="Manage culinary categories synced directly to the customer circular explorer." dark={dark} />
        {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newCat.trim()) return;
            await apiRequest('/api/admin/categories', { method: 'POST', auth: 'admin', body: JSON.stringify({ name: newCat.trim() }) });
            setNewCat('');
            flash('Category created.');
            await onReload();
          }}
          className={`rounded-2xl border p-4 flex gap-3 ${cls.panel}`}
        >
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="New category name (e.g. Seasonal Claypot)"
            className={`flex-1 h-9 rounded-xl border px-3 text-xs ${cls.input}`}
          />
          <button type="submit" className={`h-9 rounded-xl px-4 text-xs font-semibold cursor-pointer ${cls.btnPrimary}`}>Add Category</button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const count = menu.filter((d) => d.category === cat).length;
            return (
              <div key={cat} className={`rounded-2xl border p-4 flex items-center justify-between ${cls.panel}`}>
                <div>
                  <p className="text-sm font-medium">{cat}</p>
                  <p className={`text-xs font-mono-num ${cls.muted}`}>{count} dishes</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/categories/${encodeURIComponent(cat)}`, { method: 'DELETE', auth: 'admin' });
                    await onReload();
                  }}
                  className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // INGREDIENTS & INVENTORY VIEW
  if (view === 'menu-ingredients' || view === 'menu-inventory') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Ingredients & Auto-Sync Inventory"
          description="Stock depletion automatically pauses linked dishes on the storefront when auto-sync is enabled."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-inventory.csv',
                  ['SKU', 'Name', 'Category', 'Stock', 'Unit', 'Reorder Level', 'Unit Cost', 'Auto-Disable'],
                  ingredients.map((i) => [i.sku, i.name, i.category, i.stockQty, i.unit, i.reorderLevel, i.unitCost, i.autoDisableDish])
                )
              }
            />
          }
        />
        {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}

        <form onSubmit={handleAddIngredient} className={`rounded-2xl border p-4 grid grid-cols-2 lg:grid-cols-6 gap-3 items-end ${cls.panel}`}>
          <label className="col-span-2 space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Ingredient Name</span>
            <input required value={newIng.name} onChange={(e) => setNewIng({ ...newIng, name: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} />
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Stock Qty</span>
            <input type="number" step="0.1" value={newIng.stockQty} onChange={(e) => setNewIng({ ...newIng, stockQty: Number(e.target.value) })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} />
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Unit</span>
            <input value={newIng.unit} onChange={(e) => setNewIng({ ...newIng, unit: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} />
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Link Dish</span>
            <select value={newIng.linkedDishId} onChange={(e) => setNewIng({ ...newIng, linkedDishId: e.target.value })} className={`h-9 w-full rounded-xl border px-2 text-xs ${cls.input}`}>
              <option value="">None</option>
              {menu.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <button type="submit" className={`h-9 rounded-xl px-4 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${cls.btnPrimary}`}>
            <PackagePlus className="h-3.5 w-3.5" /> Add
          </button>
        </form>

        <div className={`rounded-2xl border overflow-x-auto ${cls.panel}`}>
          <table className="w-full text-xs">
            <thead>
              <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                <th className="p-3.5">Ingredient</th>
                <th className="p-3.5">Supplier</th>
                <th className="p-3.5 text-right">Stock</th>
                <th className="p-3.5 text-right">Unit Cost</th>
                <th className="p-3.5">Auto-Pause Dish</th>
                <th className="p-3.5">Quick Adjust</th>
              </tr>
            </thead>
            <tbody>
              {ingredients.map((ing) => {
                const low = ing.stockQty <= ing.reorderLevel;
                const sup = suppliers.find((s) => s.id === ing.supplierId);
                return (
                  <tr key={ing.id} className={`border-b last:border-0 ${cls.divider} ${cls.rowHover}`}>
                    <td className="p-3.5">
                      <p className="font-medium flex items-center gap-1.5">
                        {low && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                        {ing.name}
                      </p>
                      <p className={`text-[10px] font-mono-num ${cls.muted}`}>{ing.sku} · {ing.category}</p>
                    </td>
                    <td className={`p-3.5 ${cls.muted}`}>{sup?.name ?? '—'}</td>
                    <td className={`p-3.5 text-right font-mono-num font-semibold ${low ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                      {ing.stockQty} {ing.unit}
                    </td>
                    <td className="p-3.5 text-right font-mono-num">{formatMoney(ing.unitCost, currency)}</td>
                    <td className="p-3.5">
                      <span className={`text-[11px] font-medium ${ing.autoDisableDish ? 'text-emerald-600 dark:text-emerald-400' : cls.muted}`}>
                        {ing.autoDisableDish ? 'Enabled' : 'Manual'}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => handleAdjustStock(ing.id, 'restock', 5)} className={`rounded-lg border px-2 py-1 text-[11px] cursor-pointer ${cls.btnSecondary}`}>+5</button>
                        <button type="button" onClick={() => handleAdjustStock(ing.id, 'usage', 2)} className={`rounded-lg border px-2 py-1 text-[11px] cursor-pointer ${cls.btnSecondary}`}>-2</button>
                        <button type="button" onClick={() => handleAdjustStock(ing.id, 'waste', 1)} className="rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] text-rose-500 cursor-pointer">-1 Waste</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Recent Stock Movements</h3>
          <div className="space-y-2 text-xs">
            {stockMovements.slice(0, 8).map((m) => (
              <div key={m.id} className={`flex items-center justify-between border-b pb-2 last:border-0 ${cls.divider}`}>
                <div>
                  <span className="font-medium">{m.ingredientName}</span>
                  <span className={`ml-2 ${cls.muted}`}>({m.type}) · {m.note}</span>
                </div>
                <span className={`font-mono-num font-semibold ${m.qtyDelta >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                  {m.qtyDelta >= 0 ? '+' : ''}{m.qtyDelta}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // VARIATIONS / ADD-ONS INSPECTOR
  if (view === 'menu-variations' || view === 'menu-addons') {
    const withOptions = menu.filter((d) => d.optionGroups.length > 0);
    return (
      <div className="space-y-6">
        <ModuleHeader
          title={view === 'menu-variations' ? 'Food Variations & Sizes' : 'Add-ons & Extras'}
          description="Configured customization groups attached to live dishes on the storefront."
          dark={dark}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {withOptions.map((dish) => (
            <div key={dish.id} className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{dish.name}</h3>
                <span className={`text-xs font-mono-num ${cls.muted}`}>{formatMoney(dish.price, currency)}</span>
              </div>
              {dish.optionGroups.map((g) => (
                <div key={g.id} className={`rounded-xl border p-3 space-y-1.5 ${cls.panelSub}`}>
                  <p className="text-xs font-medium">{g.name} <span className={`font-normal ${cls.muted}`}>({g.multi ? 'Multi-select' : 'Single choice'})</span></p>
                  <div className="flex flex-wrap gap-1.5">
                    {g.options.map((o) => (
                      <span key={o.id} className="rounded-full border border-current/15 px-2.5 py-0.5 text-[11px]">
                        {o.label} {o.priceDelta > 0 ? `+${formatMoney(o.priceDelta, currency)}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ADD NEW / EDIT DISH FORM
  if (view === 'menu-add') {
    return (
      <div className="space-y-6">
        <ModuleHeader title={dishForm.id ? 'Edit Dish' : 'Add New Dish'} description="Changes publish immediately to the customer menu and analytics cost model." dark={dark} />
        {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}
        <form onSubmit={handleSaveDish} className={`rounded-2xl border p-6 space-y-4 max-w-3xl ${cls.panel}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Dish Name *</span>
              <input required value={dishForm.name} onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} />
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Chinese Name</span>
              <input value={dishForm.chineseName} onChange={(e) => setDishForm({ ...dishForm, chineseName: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} />
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Category</span>
              <select value={dishForm.category} onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Visual Plate Tone</span>
              <select value={dishForm.visualTone} onChange={(e) => setDishForm({ ...dishForm, visualTone: e.target.value as Dish['visualTone'] })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}>
                {['celadon', 'jade', 'clay', 'plum', 'stone', 'ink'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Sale Price ({currency})</span>
              <input type="number" step="0.5" min="1" required value={dishForm.price} onChange={(e) => setDishForm({ ...dishForm, price: Number(e.target.value) })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} />
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Unit Food Cost ({currency}) — used for profit analytics</span>
              <input type="number" step="0.1" min="0" value={dishForm.costPrice} onChange={(e) => setDishForm({ ...dishForm, costPrice: Number(e.target.value) })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Description</span>
            <textarea rows={3} value={dishForm.description} onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} />
          </label>
          <label className="block space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Ingredients (comma separated)</span>
            <input value={dishForm.ingredients} onChange={(e) => setDishForm({ ...dishForm, ingredients: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnSecondary}`}>
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Dish Photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
            </label>
            {dishForm.image && <span className="text-[11px] text-emerald-600 truncate max-w-xs">{dishForm.image}</span>}
          </div>
          <div className="flex flex-wrap gap-4 text-xs pt-1">
            {(['available', 'featured', 'chefSpecial', 'popular'] as const).map((k) => (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer capitalize">
                <input type="checkbox" checked={dishForm[k]} onChange={(e) => setDishForm({ ...dishForm, [k]: e.target.checked })} />
                <span>{k}</span>
              </label>
            ))}
          </div>
          <button type="submit" className={`rounded-xl px-6 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${cls.btnPrimary}`}>
            <Plus className="h-3.5 w-3.5" /> Save Dish
          </button>
        </form>
      </div>
    );
  }

  // ALL FOOD ITEMS / AVAILABILITY MATRIX
  const filtered = menu.filter((d) =>
    `${d.name} ${d.chineseName} ${d.category}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <ModuleHeader
        title={view === 'menu-availability' ? 'Dish Availability Matrix' : 'All Menu Items'}
        description={`${menu.length} live dishes across ${categories.length} categories with profit margin tracking.`}
        dark={dark}
        actions={
          <ExportButtons
            dark={dark}
            onCsv={() =>
              downloadCsv(
                'qingshi-menu.csv',
                ['Name', 'Category', 'Price', 'Cost', 'Available', 'Featured', 'Chef Special'],
                menu.map((d) => [d.name, d.category, d.price, d.costPrice ?? '', d.available, Boolean(d.featured), Boolean(d.chefSpecial)])
              )
            }
          />
        }
      />
      {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search menu dishes..."
        className={`h-10 w-full max-w-md rounded-xl border px-3.5 text-xs outline-none ${cls.input}`}
      />

      <div className={`rounded-2xl border overflow-x-auto ${cls.panel}`}>
        <table className="w-full text-xs">
          <thead>
            <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
              <th className="p-3.5">Dish</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5 text-right">Price</th>
              <th className="p-3.5 text-right">Cost</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Featured</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => (
              <tr key={d.id} className={`border-b last:border-0 ${cls.divider} ${cls.rowHover}`}>
                <td className="p-3.5">
                  <p className="font-medium">{d.name}</p>
                  <p className={`text-[11px] ${cls.muted}`}>{d.chineseName} · {d.prepMinutes}m</p>
                </td>
                <td className={`p-3.5 ${cls.muted}`}>{d.category}</td>
                <td className="p-3.5 text-right font-mono-num font-semibold">{formatMoney(d.price, currency)}</td>
                <td className={`p-3.5 text-right font-mono-num ${cls.muted}`}>{formatMoney(d.costPrice ?? 0, currency)}</td>
                <td className="p-3.5">
                  <button type="button" onClick={() => handleToggleDish(d, 'available')} className="cursor-pointer">
                    <StatusBadge status={d.available ? 'Active' : 'Inactive'} />
                  </button>
                </td>
                <td className="p-3.5">
                  <button
                    type="button"
                    onClick={() => handleToggleDish(d, 'featured')}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] cursor-pointer ${
                      d.featured ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-300' : cls.btnSecondary
                    }`}
                  >
                    {d.featured ? 'Featured' : 'Standard'}
                  </button>
                </td>
                <td className="p-3.5 text-right">
                  <button type="button" onClick={() => handleDeleteDish(d.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer" aria-label={`Delete ${d.name}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
