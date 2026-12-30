'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase, Product, Settings } from '@/lib/supabase';
import {
  Plus,
  Minus,
  Trash2,
  LogOut,
  Package,
  ClipboardList,
  Settings as SettingsIcon,
  ArrowLeft,
  Save,
  X,
  Upload,
  ChevronDown,
  Search,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

type OrderItem = {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
};

type Order = {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  delivery_method: string;
  delivery_address: string;
  payment_method: string;
  total: number;
  status: 'pendiente' | 'confirmado' | 'entregado' | 'cancelado';
  notes: string;
  created_at: string;
  order_items: OrderItem[];
};

const PACK_OPTIONS = [1, 4, 6, 8, 10, 12, 16, 20, 24];

const PRESET_CATEGORIES = [
  'Platos de sitio',
  'Portacubiertos',
  'Servilletas',
] as const;

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'platos de sitio':
    'Platos de sitio redondos de 34 cm en papel obra 80 gr FSC, con estampas exclusivas para vestir la mesa con calidez y armonía.',
  'portacubiertos':
    'Portacubiertos diseñados para presentar cubiertos y servilletas con prolijidad en reuniones, eventos y uso diario.',
  'servilletas':
    'Servilletas con estampas coordinadas para acompañar cada ocasión, pensadas para combinar con nuestras líneas de mesa.',
};

const normalizeCategoryKey = (category: string) =>
  category
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const matchPresetCategory = (category: string): (typeof PRESET_CATEGORIES)[number] | null => {
  const key = normalizeCategoryKey(category);
  if (key === 'platos de sitio' || key === 'plato de sitio' || key.includes('plato')) {
    return 'Platos de sitio';
  }
  if (key === 'portacubiertos' || key.includes('cubiert')) {
    return 'Portacubiertos';
  }
  if (key === 'servilletas' || key === 'servilleta' || key.includes('servilleta')) {
    return 'Servilletas';
  }
  return null;
};

const getCategoryDescription = (category: string) => {
  const preset = matchPresetCategory(category);
  if (!preset) return '';
  return CATEGORY_DESCRIPTIONS[normalizeCategoryKey(preset)] || '';
};

const SURFACE_CARD =
  'group relative overflow-hidden rounded-3xl border border-white/80 bg-white/78 backdrop-blur-xl shadow-[0_18px_44px_-18px_rgba(26,25,24,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-white hover:bg-white/95 hover:shadow-[0_28px_60px_-18px_rgba(26,25,24,0.32),inset_0_1px_0_rgba(255,255,255,1)]';

const SURFACE_INPUT =
  'rounded-xl border border-[#1A1918]/14 bg-white/75 px-3 py-2 text-sm text-[#1A1918] shadow-[inset_0_1px_2px_rgba(26,25,24,0.05)] backdrop-blur-sm transition-all duration-200 focus:border-[#1A1918]/45 focus:bg-white focus:shadow-[0_8px_24px_-12px_rgba(26,25,24,0.25)] focus:outline-none focus:ring-4 focus:ring-[#1A1918]/8';

export default function AdminPage() {
  const [session, setSession] = useState<any>(null);

  const [bulkCategory, setBulkCategory] = useState<string>("Platos de sitio");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "name-asc" | "stock-desc" | "stock-asc">("oldest");
  const [bulkPrice, setBulkPrice] = useState<string>("");
  const [bulkSaving, setBulkSaving] = useState<boolean>(false);
  const [bulkMsg, setBulkMsg] = useState<string>("");
  const [stockUnlocked, setStockUnlocked] = useState<boolean>(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState<boolean>(false);
  const [editStock, setEditStock] = useState<number>(0);

  async function applyBulkPrice() {
    const parsed = Number(bulkPrice);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setBulkMsg("Ingresá un precio válido.");
      return;
    }
    setBulkSaving(true);
    setBulkMsg("");
    const { error } = await supabase
      .from("products")
      .update({ price: parsed })
      .eq("category", bulkCategory);
    if (error) {
      setBulkMsg("Error al actualizar: " + error.message);
    } else {
      setProducts((prev: any[]) =>
        prev.map((p: any) => (p.category === bulkCategory ? { ...p, price: parsed } : p))
      );
      setBulkMsg(`Listo: ${bulkCategory} actualizado a ${parsed.toLocaleString("es-AR")}.`);
      setBulkPrice("");
    }
    setBulkSaving(false);
  }
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'productos' | 'pedidos' | 'config'>('productos');
  const [products, setProducts] = useState<Product[]>([]);
  const [editName, setEditName] = useState<string>("");
  const [editCategory, setEditCategory] = useState<string>("Platos de sitio");
  const [editPrice, setEditPrice] = useState<string>("0");
  const [editImageUrl, setEditImageUrl] = useState<string>("");
  const [editSaving, setEditSaving] = useState<boolean>(false);


  const [orders, setOrders] = useState<Order[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [toast, setToast] = useState<string | null>(null);

  // Fondo blanco animado / spotlight reactivo al mouse
  const [pointer, setPointer] = useState({ x: 50, y: 18, active: false });

  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });

  // Formulario de producto
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [categoryMode, setCategoryMode] = useState<'preset' | 'custom'>('preset');
  const [pCategory, setPCategory] = useState<string>('Platos de sitio');
  const [pDesc, setPDesc] = useState<string>(getCategoryDescription('Platos de sitio'));
  const [pPrice, setPPrice] = useState('');
  const [pPackQty, setPPackQty] = useState('6');
  const [pStock, setPStock] = useState('10');
  const [pImage, setPImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const categoryMenuRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreviewImage(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target as Node)) {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const loadAll = async () => {
    const [{ data: prods, error: prodErr }, { data: ords }, { data: set }] = await Promise.all([
      supabase.from('products').select('*').order("id", { ascending: true }),
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);
    if (prodErr) console.error('Error cargando productos:', prodErr);
    if (prods) {
      setProducts(prods);
      const nextDrafts: Record<string, string> = {};
      prods.forEach((p) => {
        nextDrafts[p.id] = String(p.stock);
      });
      setStockDrafts(nextDrafts);
    }
    if (ords) setOrders(ords as Order[]);
    if (set) setSettings(set);
  };

  useEffect(() => {
    if (!session) return;
    loadAll();

    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, loadAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Todas', ...PRESET_CATEGORIES]);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const stats = useMemo(() => {
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    const pendingOrders = orders.filter((o) => o.status === 'pendiente').length;
    return { lowStock, outOfStock, pendingOrders };
  }, [products, orders]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = products.filter((p) => {
      const matchesCat = categoryFilter === 'Todas' || p.category === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.unit_label || '').toLowerCase().includes(q)
      );
    });
    return [...base].sort((a: any, b: any) => {
      if (sortOrder === 'newest') return Number(b.id ?? 0) - Number(a.id ?? 0);
      if (sortOrder === 'name-asc') return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'es');
      if (sortOrder === 'stock-desc') return Number(b.stock ?? 0) - Number(a.stock ?? 0);
      if (sortOrder === 'stock-asc') return Number(a.stock ?? 0) - Number(b.stock ?? 0);
      return Number(a.id ?? 0) - Number(b.id ?? 0);
    });
  }, [products, searchQuery, categoryFilter, sortOrder]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPointer({ x, y, active: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError('Email o contraseña incorrectos.');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const openNewProduct = () => {
    const defaultCategory = 'Platos de sitio';
    setEditingId(null);
    setPName('');
    setCategoryMenuOpen(false);
    setCategoryMode('preset');
    setPCategory(defaultCategory);
    setPDesc(getCategoryDescription(defaultCategory));
    setPPrice('');
    setPPackQty('6');
    setPStock('10');
    setPImage('');
    setModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    const rawCategory = p.category || 'Platos de sitio';
    const matchedPreset = matchPresetCategory(rawCategory);
    setEditingId(p.id);
    setPName(p.name);
    setCategoryMenuOpen(false);
    if (matchedPreset) {
      setCategoryMode('preset');
      setPCategory(matchedPreset);
      setPDesc(p.description || getCategoryDescription(matchedPreset));
    } else {
      setCategoryMode('custom');
      setPCategory(rawCategory);
      setPDesc(p.description || '');
    }
    setPPrice(String(p.price));
    const match = (p.unit_label || '').match(/\d+/);
    setPPackQty(match ? match[0] : '1');
    setPStock(String(p.stock));
    setPImage(p.image_url || '');
    setModalOpen(true);
  };

  const selectPresetCategory = (preset: (typeof PRESET_CATEGORIES)[number]) => {
    setCategoryMode('preset');
    setPCategory(preset);
    setPDesc(getCategoryDescription(preset));
    setCategoryMenuOpen(false);
  };

  const selectCustomCategory = () => {
    setCategoryMode('custom');
    if (matchPresetCategory(pCategory)) {
      setPCategory('');
      setPDesc('');
    }
    setCategoryMenuOpen(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('productos')
        .upload(fileName, file, { upsert: true });

      if (uploadError) {
        alert(`Error al subir la foto: ${uploadError.message}`);
        return;
      }

      const { data } = supabase.storage.from('productos').getPublicUrl(fileName);
      setPImage(data.publicUrl);
      showToast('Foto subida');
    } finally {
      setUploading(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const qtyNum = Math.max(1, Number(pPackQty) || 1);
    const unitLabel = qtyNum === 1 ? 'Unidad' : `Pack x ${qtyNum}`;

    const trimmedCategory = pCategory.trim() || 'Platos de sitio';
    const matchedPreset = matchPresetCategory(trimmedCategory);
    const finalCategory =
      categoryMode === 'preset' ? matchedPreset || trimmedCategory : trimmedCategory;
    const autoDesc = getCategoryDescription(finalCategory);
    const finalDesc = autoDesc || pDesc.trim();

    const payload = {
      name: pName.trim(),
      category: finalCategory,
      description: finalDesc,
      price: Number(pPrice) || 0,
      unit_label: unitLabel,
      stock: Math.max(0, Number(pStock) || 0),
      image_url: pImage.trim(),
      active: true,
    };

    const { error } = editingId
      ? await supabase.from('products').update(payload).eq('id', editingId)
      : await supabase.from('products').insert(payload);

    setSaving(false);

    if (error) {
      alert(`No se pudo guardar el producto: ${error.message}`);
      return;
    }

    setModalOpen(false);
    showToast(editingId ? 'Producto actualizado' : 'Producto creado');
    await loadAll();
  };

  const setExactStock = async (p: Product, nextValue: number) => {
    const nextStock = Math.max(0, Math.round(nextValue));
    if (nextStock === p.stock) return;
    setBusyProductId(p.id);
    const { error } = await supabase.from('products').update({ stock: nextStock }).eq('id', p.id);
    setBusyProductId(null);
    if (error) {
      alert(`Error al actualizar stock: ${error.message}`);
    } else {
      showToast(`Stock de "${p.name}": ${nextStock}`);
      loadAll();
    }
  };

  const adjustStock = async (p: Product, delta: number) => {
    await setExactStock(p, p.stock + delta);
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('¿Eliminar este producto?')) return;
    setBusyProductId(id);
    const { error } = await supabase.from('products').delete().eq('id', id);
    setBusyProductId(null);
    if (error) {
      alert(`Error al eliminar: ${error.message}`);
    } else {
      showToast('Producto eliminado');
      loadAll();
    }
  };

  const updateOrderStatus = async (order: Order, nextStatus: Order['status']) => {
    if (nextStatus === 'cancelado') {
      if (!confirm('¿Cancelar el pedido y reponer el stock automáticamente?')) return;
      await supabase.rpc('cancel_order_and_restock', { p_order_id: order.id });
      showToast(`Pedido #${order.order_number} cancelado y repuesto`);
    } else {
      await supabase.from('orders').update({ status: nextStatus }).eq('id', order.id);
      showToast(`Pedido #${order.order_number}: ${nextStatus}`);
    }
    loadAll();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from('settings')
      .update({
        whatsapp_number: settings.whatsapp_number,
        instagram: settings.instagram,
        bank_alias: settings.bank_alias,
        bank_cbu: settings.bank_cbu,
      })
      .eq('id', 1);
    if (error) alert(`Error al guardar: ${error.message}`);
    else showToast('Configuración guardada');
  };

  const renderStockBadge = (stock: number) => {
    if (stock > 0) return null;
    return (
      <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">
        Sin stock
      </span>
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F3F1ED] p-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-16 animate-pulse rounded-3xl bg-white/80 shadow-md" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-24 animate-pulse rounded-3xl bg-white/80 shadow-md" />
            <div className="h-24 animate-pulse rounded-3xl bg-white/80 shadow-md" />
            <div className="h-24 animate-pulse rounded-3xl bg-white/80 shadow-md" />
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div
        onPointerMove={handlePointerMove}
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F3F1ED] px-4"
      >
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(640px circle at ${pointer.x}% ${pointer.y}%, rgba(255,255,255,0.95), rgba(255,255,255,0.35) 45%, transparent 75%)`,
          }}
        />
        <form onSubmit={handleLogin} className={`relative w-full max-w-sm p-5 ${SURFACE_CARD}`}>
          <div className="mb-4 text-center">
            <h1 className="font-serif text-2xl text-[#1A1918]">Panel de Stock</h1>
            <p className="mt-1 text-xs uppercase tracking-widest text-[#736F6A]">
              María Medina Home &amp; Deco
            </p>
          </div>
          {authError && (
            <p className="mb-4 rounded-xl border border-red-200 bg-red-50/95 p-2.5 text-center text-xs text-red-700">
              {authError}
            </p>
          )}
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <button
              type="submit"
              className="mt-2 w-full rounded-full bg-[#1A1918] py-2.5 text-xs uppercase tracking-widest text-white shadow-[0_14px_28px_-10px_rgba(26,25,24,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D] active:scale-[0.99]"
            >
              Ingresar
            </button>
          </div>
          <Link
            href="/"
            className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#736F6A] transition hover:text-[#1A1918]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a la tienda
          </Link>
        </form>
      </div>
    );
  }

  const sortedProducts: Product[] = [...filteredProducts].sort((a: any, b: any) => {
    if (sortOrder === "newest") return Number(b.id ?? 0) - Number(a.id ?? 0);
    if (sortOrder === "name-asc") return String(a.name ?? "").localeCompare(String(b.name ?? ""), "es");
    if (sortOrder === "stock-desc") return Number(b.stock ?? 0) - Number(a.stock ?? 0);
    if (sortOrder === "stock-asc") return Number(a.stock ?? 0) - Number(b.stock ?? 0);
    return Number(a.id ?? 0) - Number(b.id ?? 0);
  });
  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointer((prev) => ({ ...prev, active: false }))}
      className="relative min-h-screen overflow-x-clip bg-[#F3F1ED] text-[#1A1918]"
    >
      {/* Fondo blanco translúcido animado que reacciona al mouse */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-300 ease-out"
        style={{
          background: pointer.active
            ? `radial-gradient(760px circle at ${pointer.x}% ${pointer.y}%, rgba(255,255,255,0.96), rgba(255,255,255,0.52) 38%, rgba(255,255,255,0.12) 72%)`
            : 'radial-gradient(900px circle at 50% 0%, rgba(255,255,255,0.92), rgba(255,255,255,0.2) 65%, transparent)',
        }}
      />

      {/* Toast flotante */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-white/80 bg-[#1A1918]/92 px-4 py-2.5 text-xs font-medium text-white shadow-[0_18px_40px_-10px_rgba(26,25,24,0.55)] backdrop-blur-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          {toast}
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/72 backdrop-blur-xl shadow-[0_10px_30px_-16px_rgba(26,25,24,0.22)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="shrink-0 rounded-full border border-[#1A1918]/12 bg-white/85 p-2 text-[#736F6A] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#1A1918]/35 hover:text-[#1A1918]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-xl text-[#1A1918]">Panel de Stock</h1>
              <p className="truncate text-[11px] text-[#736F6A]">{session.user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#1A1918]/12 bg-white/85 px-3.5 py-1.5 text-xs text-[#1A1918] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-4">
        {/* Métricas rápidas */}
        <div className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className={`${SURFACE_CARD} px-3.5 py-3.5 sm:px-5 sm:py-4`}>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#736F6A]">Catálogo</p>
            <p className="mt-1 font-serif text-2xl tabular-nums text-[#1A1918]">
              {products.length}
            </p>
          </div>
          <div className={`${SURFACE_CARD} px-3.5 py-3.5 sm:px-5 sm:py-4`}>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#736F6A]">Bajo / Sin stock</p>
            <p className="mt-1 font-serif text-2xl tabular-nums text-[#1A1918]">
              {stats.lowStock + stats.outOfStock}
            </p>
          </div>
          <div className={`${SURFACE_CARD} px-3.5 py-3.5 sm:px-5 sm:py-4`}>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#736F6A]">Pendientes</p>
            <p className="mt-1 font-serif text-2xl tabular-nums text-[#1A1918]">
              {stats.pendingOrders}
            </p>
          </div>
        </div>

        {/* Pestañas */}
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            onClick={() => setTab('productos')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider transition duration-200 hover:-translate-y-0.5 ${
              tab === 'productos'
                ? 'border-[#1A1918] bg-[#1A1918] text-white shadow-[0_12px_26px_-10px_rgba(26,25,24,0.55)]'
                : 'border-white/80 bg-white/75 text-[#736F6A] shadow-sm backdrop-blur-md hover:bg-white hover:text-[#1A1918]'
            }`}
          >
            <Package className="h-4 w-4" />
            Productos ({products.length})
          </button>
          <button
            onClick={() => setTab('pedidos')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider transition duration-200 hover:-translate-y-0.5 ${
              tab === 'pedidos'
                ? 'border-[#1A1918] bg-[#1A1918] text-white shadow-[0_12px_26px_-10px_rgba(26,25,24,0.55)]'
                : 'border-white/80 bg-white/75 text-[#736F6A] shadow-sm backdrop-blur-md hover:bg-white hover:text-[#1A1918]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Pedidos ({orders.length})
          </button>
          <button
            onClick={() => setTab('config')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider transition duration-200 hover:-translate-y-0.5 ${
              tab === 'config'
                ? 'border-[#1A1918] bg-[#1A1918] text-white shadow-[0_12px_26px_-10px_rgba(26,25,24,0.55)]'
                : 'border-white/80 bg-white/75 text-[#736F6A] shadow-sm backdrop-blur-md hover:bg-white hover:text-[#1A1918]'
            }`}
          >
            <SettingsIcon className="h-4 w-4" />
            Alias / WhatsApp
          </button>
        </div>

        {tab === 'productos' && (
          <div>
            <div className="mb-4 flex flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736F6A]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar producto o categoría..."
                    className={`w-full pl-9 ${SURFACE_INPUT}`}
                  />
                </div>
                <button
                  onClick={openNewProduct}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#1A1918] px-5 py-2.5 text-xs uppercase tracking-wider text-white shadow-[0_14px_30px_-10px_rgba(26,25,24,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D] active:scale-[0.99]"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo producto
                </button>
              </div>

              {/* Filtros rápidos por categoría */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full border px-3 py-1 text-[11px] transition duration-200 hover:-translate-y-0.5 ${
                      categoryFilter === cat
                        ? 'border-[#1A1918] bg-[#1A1918]/90 text-white shadow-sm'
                        : 'border-white/75 bg-white/65 text-[#736F6A] backdrop-blur-sm hover:bg-white hover:text-[#1A1918]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className={`${SURFACE_CARD} py-12 text-center text-sm text-[#736F6A]`}>
                {products.length === 0
                  ? 'Todavía no hay productos cargados.'
                  : 'No hay productos que coincidan con el filtro.'}
              </div>
            ) : (
              <>
                {/* Celular: tarjetas apiladas sin scroll horizontal */}
                <div className="space-y-3 md:hidden">
                  {sortedProducts.map((p: Product) => {
                    const isBusy = busyProductId === p.id;
  const sortedProducts: Product[] = [...filteredProducts].sort((a: any, b: any) => {
    if (sortOrder === "newest") return Number(b.id ?? 0) - Number(a.id ?? 0);
    if (sortOrder === "name-asc") return String(a.name ?? "").localeCompare(String(b.name ?? ""), "es");
    if (sortOrder === "stock-desc") return Number(b.stock ?? 0) - Number(a.stock ?? 0);
    if (sortOrder === "stock-asc") return Number(a.stock ?? 0) - Number(b.stock ?? 0);
    return Number(a.id ?? 0) - Number(b.id ?? 0);
  });
                    return (
                      <div key={p.id} className={`${SURFACE_CARD} p-4`}>
                        <div className="flex items-start gap-3">
                          {p.image_url ? (
                            <button type="button" onClick={() => setPreviewImage({ src: p.image_url, name: p.name })} className="group relative shrink-0 cursor-zoom-in overflow-hidden rounded-md" title="Ver imagen en grande"><img
                              src={p.image_url}
                              alt={p.name}
                              className="h-9 w-9 shrink-0 rounded-2xl border border-white/80 object-cover shadow-md transition duration-300 group-hover:scale-105"
                            /></button>
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#1A1918]/5 text-[10px] text-[#736F6A]">
                              Sin foto
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[10px] uppercase tracking-[0.18em] text-[#736F6A]">
                                {p.category}
                              </p>
                              {renderStockBadge(p.stock)}
                            </div>
                            <h3 className="truncate font-serif text-base text-[#1A1918]">
                              {p.name}
                            </h3>
                            <p className="text-xs text-[#736F6A]">{p.unit_label}</p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[#1A1918]/8 pt-3 text-xs">
                          <div>
                            <span className="text-[#736F6A]">Precio: </span>
                            <span className="text-sm font-semibold tabular-nums text-[#1A1918]">
                              {formatPrice(p.price)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => adjustStock(p, -1)}
                              aria-label="Restar stock"
                              className="rounded-full border border-[#1A1918]/12 bg-white/90 p-1.5 text-[#1A1918] shadow-xs transition hover:scale-105 hover:border-[#1A1918]/35 disabled:opacity-50"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              disabled={isBusy}
                              value={stockDrafts[p.id] ?? String(p.stock)}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              onBlur={() => setExactStock(p, Number(stockDrafts[p.id] ?? p.stock))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="w-14 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none rounded-lg border border-[#1A1918]/12 bg-white/90 px-1.5 py-1 text-center text-xs font-semibold tabular-nums text-[#1A1918] focus:border-[#1A1918]/40 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => adjustStock(p, 1)}
                              aria-label="Sumar stock"
                              className="rounded-full border border-[#1A1918]/12 bg-white/90 p-1.5 text-[#1A1918] shadow-xs transition hover:scale-105 hover:border-[#1A1918]/35 disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="flex-1 rounded-full border border-[#1A1918]/12 bg-white/90 py-2 text-xs font-medium text-[#1A1918] shadow-xs transition hover:border-[#1A1918]/35 hover:bg-white"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => deleteProduct(p.id)}
                            className="flex items-center justify-center gap-1 rounded-full border border-red-200/80 bg-red-50/70 px-4 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Escritorio: tabla completa */}
                <div className="mb-3 hidden space-y-3 md:block">
                  <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4">
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-neutral-600">
                          Categoría
                        </label>
                        <select
                          value={bulkCategory}
                          onChange={(e) => setBulkCategory(e.target.value)}
                          className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                        >
                          <option value="Platos de sitio">Platos de sitio</option>
                          <option value="Portacubiertos">Portacubiertos</option>
                          <option value="Servilletas">Servilletas</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-neutral-600">
                          Precio general ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="Ej: 45000"
                          value={bulkPrice}
                          onChange={(e) => setBulkPrice(e.target.value)}
                          className="w-40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={applyBulkPrice}
                        disabled={bulkSaving || !bulkPrice}
                        className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {bulkSaving ? 'Aplicando...' : 'Aplicar a toda la categoría'}
                      </button>
                    </div>
                    {bulkMsg && (
                      <p className="text-xs font-medium text-emerald-700">{bulkMsg}</p>
                    )}
                  </div>

                  <div
                    data-pro-toolbar="true"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1A1918]/12 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#1A1918]">Ordenar por</span>
                      <select
                        data-sort-select="true"
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value as any)}
                        className="rounded-lg border border-[#1A1918]/15 bg-[#F8F7F5] px-2.5 py-1 text-xs text-[#1A1918] focus:border-[#1A1918] focus:outline-none"
                      >
                        <option value="oldest">Más antiguos (orden original)</option>
                        <option value="newest">Más recientes (últimos creados)</option>
                        <option value="name-asc">Nombre (A–Z)</option>
                        <option value="stock-desc">Mayor stock</option>
                        <option value="stock-asc">Menor stock</option>
                      </select>
                      <span className="text-[11px] text-neutral-400">
                        El stock no reordena la tabla al editar
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStockUnlocked((v) => !v)}
                      className={`rounded-lg border px-3 py-1 text-[11px] font-medium transition ${stockUnlocked ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-[#1A1918]/15 bg-[#F8F7F5] text-[#1A1918]'}`}
                    >
                      {stockUnlocked ? 'Modo edición' : 'Modo lectura'}
                    </button>
                  </div>
                </div>

                <div className={`hidden overflow-hidden md:block ${SURFACE_CARD}`}>
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#1A1918]/8 bg-white/65 text-xs uppercase tracking-wider text-[#736F6A]">
                      <tr>
                        <th className="px-3 py-2">Producto</th>
                        <th className="px-3 py-2">Categoría</th>
                        <th className="px-3 py-2">Precio</th>
                        <th className="px-3 py-2">Stock (packs)</th>
                        <th className="px-3 py-2 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A1918]/6">
                      {sortedProducts.map((p: Product) => {
                        const isBusy = busyProductId === p.id;
                        return (
                          <tr
                            key={p.id}
                            className="transition-colors duration-200 hover:/85 odd:bg-white even:bg-neutral-50/90 border-b border-neutral-200 hover:bg-amber-50/40 transition-colors"
                          >
                            <td className="px-4 py-1.5 text-xs tabular-nums">
                              <div className="flex items-center gap-3">
                                {p.image_url ? (
                                  <button type="button" onClick={() => setPreviewImage({ src: p.image_url, name: p.name })} className="group relative shrink-0 cursor-zoom-in overflow-hidden rounded-md" title="Ver imagen en grande"><img
                                    src={p.image_url}
                                    alt={p.name}
                                    className="h-11 w-11 rounded-xl border border-white/80 object-cover shadow-sm transition duration-300 group-hover:scale-105"
                                  /></button>
                                ) : (
                                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1A1918]/5 text-[10px] text-[#736F6A]">
                                    Sin foto
                                  </div>
                                )}
                                <div>
                                  <div className="font-medium text-[#1A1918]">{p.name}</div>
                                  <div className="text-xs text-[#736F6A]">{p.unit_label}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-1.5 text-xs tabular-nums text-xs text-[#736F6A]">
                              <div className="flex items-center gap-2">
                                <span>{p.category}</span>
                                {renderStockBadge(p.stock)}
                              </div>
                            </td>
                            <td className="px-4 py-1.5 text-xs tabular-nums font-medium tabular-nums text-[#1A1918]">
                              {formatPrice(p.price)}
                            </td>
                            <td className="px-4 py-1.5 text-xs tabular-nums">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => adjustStock(p, -1)}
                                  className="rounded-full border border-[#1A1918]/12 bg-white/85 p-1 transition hover:scale-105 hover:border-[#1A1918]/35 disabled:opacity-50"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  disabled={isBusy}
                                  value={stockDrafts[p.id] ?? String(p.stock)}
                                  onChange={(e) =>
                                    setStockDrafts((prev) => ({
                                      ...prev,
                                      [p.id]: e.target.value,
                                    }))
                                  }
                                  onBlur={() =>
                                    setExactStock(p, Number(stockDrafts[p.id] ?? p.stock))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.currentTarget.blur();
                                  }}
                                  className="w-14 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none rounded-lg border border-[#1A1918]/12 bg-white/85 px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-[#1A1918] focus:border-[#1A1918]/40 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => adjustStock(p, 1)}
                                  className="rounded-full border border-[#1A1918]/12 bg-white/85 p-1 transition hover:scale-105 hover:border-[#1A1918]/35 disabled:opacity-50"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-1.5 text-xs tabular-nums text-right">
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="rounded-xl border border-[#1A1918]/12 bg-white/85 px-3 py-1 text-xs shadow-2xs transition hover:-translate-y-0.5 hover:border-[#1A1918]/35 hover:bg-white"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => deleteProduct(p.id)}
                                  className="rounded-xl border border-red-200/80 bg-red-50/60 p-1.5 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'pedidos' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className={`${SURFACE_CARD} py-12 text-center text-sm text-[#736F6A]`}>
                Todavía no hay pedidos registrados.
              </div>
            ) : (
              orders.map((order) => (
                <div key={order.id} className={`${SURFACE_CARD} p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1A1918]/8 pb-3">
                    <div>
                      <p className="font-serif text-lg text-[#1A1918]">
                        Pedido #{order.order_number} · {order.customer_name}
                      </p>
                      <p className="text-xs text-[#736F6A]">
                        {new Date(order.created_at).toLocaleString('es-AR')} ·{' '}
                        {order.delivery_method}
                        {order.delivery_address ? ` (${order.delivery_address})` : ''} ·{' '}
                        {order.payment_method}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold tabular-nums text-[#1A1918]">
                        {formatPrice(order.total)}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateOrderStatus(order, e.target.value as Order['status'])
                        }
                        className="rounded-full border border-[#1A1918]/12 bg-white/90 px-3 py-1 text-xs capitalize text-[#1A1918] shadow-xs"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="confirmado">Confirmado</option>
                        <option value="entregado">Entregado</option>
                        <option value="cancelado">Cancelado (reponer stock)</option>
                      </select>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs tabular-nums text-[#1A1918]">
                    {order.order_items?.map((item) => (
                      <li key={item.id}>
                        • {item.quantity}x {item.product_name} ({formatPrice(item.unit_price)})
                      </li>
                    ))}
                  </ul>
                  {order.notes && (
                    <p className="mt-2 rounded-xl bg-[#1A1918]/5 px-3 py-2 text-xs text-[#736F6A]">
                      Notas: {order.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'config' && (
          <form onSubmit={saveSettings} className={`max-w-lg space-y-4 p-6 ${SURFACE_CARD}`}>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                WhatsApp (sin +, ej: 5493814012139)
              </label>
              <input
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                Instagram
              </label>
              <input
                value={settings.instagram}
                onChange={(e) => setSettings({ ...settings, instagram: e.target.value })}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                Alias para transferencias
              </label>
              <input
                value={settings.bank_alias || ''}
                onChange={(e) => setSettings({ ...settings, bank_alias: e.target.value })}
                placeholder="Ej: mariamedina.deco"
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#736F6A]">
                CBU / CVU
              </label>
              <input
                value={settings.bank_cbu || ''}
                onChange={(e) => setSettings({ ...settings, bank_cbu: e.target.value })}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-full bg-[#1A1918] px-5 py-2.5 text-xs uppercase tracking-wider text-white shadow-[0_14px_30px_-10px_rgba(26,25,24,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D]"
            >
              <Save className="h-4 w-4" />
              Guardar cambios
            </button>
          </form>
        )}
      </div>

      {/* Modal agregar/editar producto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/35 p-4 backdrop-blur-md">
          <form
            onSubmit={saveProduct}
            className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-white/85 bg-white/92 p-6 shadow-[0_32px_76px_-18px_rgba(26,25,24,0.45),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl text-[#1A1918]">
                  {editingId ? 'Editar producto' : 'Nuevo producto'}
                </h2>
                <Sparkles className="h-4 w-4 text-[#736F6A]" />
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-[#736F6A] transition hover:bg-[#1A1918]/5 hover:text-[#1A1918]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#736F6A]">Nombre *</label>
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Ej: Plato de sitio Línea Clásica"
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>

            <div className="relative" ref={categoryMenuRef}>
              <label className="mb-1 block text-xs text-[#736F6A]">Categoría</label>
              <button
                type="button"
                onClick={() => setCategoryMenuOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between text-left ${SURFACE_INPUT}`}
              >
                <span className="truncate">
                  {categoryMode === 'custom'
                    ? pCategory || 'Nueva categoría...'
                    : pCategory || 'Seleccionar categoría'}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#736F6A] transition-transform duration-200 ${
                    categoryMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {categoryMenuOpen && (
                <div className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-2xl border border-white/80 bg-white/95 shadow-[0_22px_48px_-14px_rgba(26,25,24,0.3)] backdrop-blur-xl">
                  {PRESET_CATEGORIES.map((preset) => {
                    const active = categoryMode === 'preset' && pCategory === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => selectPresetCategory(preset)}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition ${
                          active
                            ? 'bg-[#1A1918] font-medium text-white'
                            : 'text-[#1A1918] hover:bg-[#1A1918]/5'
                        }`}
                      >
                        <span>{preset}</span>
                        {active && <span className="text-[10px] uppercase">Activa</span>}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={selectCustomCategory}
                    className={`flex w-full items-center gap-1.5 border-t border-[#1A1918]/8 px-3.5 py-2.5 text-left text-xs font-medium transition ${
                      categoryMode === 'custom'
                        ? 'bg-[#1A1918] text-white'
                        : 'bg-[#F8F7F4]/80 text-[#1A1918] hover:bg-[#1A1918]/5'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nueva categoría
                  </button>
                </div>
              )}

              {categoryMode === 'custom' && (
                <input
                  required
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  placeholder="Escribí el nombre de la nueva categoría"
                  className={`mt-2 w-full ${SURFACE_INPUT}`}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#736F6A]">Unidades por pack</label>
                <input
                  type="number"
                  min={1}
                  required
                  list="pack-qty-options"
                  value={pPackQty}
                  onChange={(e) => setPPackQty(e.target.value)}
                  placeholder="Elegí o escribí"
                  className={`w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tabular-nums ${SURFACE_INPUT}`}
                />
                <datalist id="pack-qty-options">
                  {PACK_OPTIONS.map((n) => (
                    <option key={n} value={n} label={n === 1 ? '1 unidad' : `Pack x ${n}`} />
                  ))}
                </datalist>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {[1, 6, 12, 24].map((presetQty) => (
                    <button
                      key={presetQty}
                      type="button"
                      onClick={() => setPPackQty(String(presetQty))}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] tabular-nums transition ${
                        Number(pPackQty) === presetQty
                          ? 'border-[#1A1918] bg-[#1A1918] text-white shadow-xs'
                          : 'border-[#1A1918]/10 bg-white/75 text-[#736F6A] hover:bg-white hover:text-[#1A1918]'
                      }`}
                    >
                      {presetQty === 1 ? '1u' : `x${presetQty}`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#736F6A]">Precio del pack ($) *</label>
                <input
                  type="number"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className={`w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tabular-nums ${SURFACE_INPUT}`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#736F6A]">Stock (cantidad de packs) *</label>
              <input
                type="number"
                required
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
                className={`w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tabular-nums ${SURFACE_INPUT}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#736F6A]">Foto del producto</label>
              <div className="flex items-center gap-3">
                {pImage ? (
                  <img
                    src={pImage}
                    alt="Vista previa"
                    className="h-16 w-16 rounded-2xl border border-white/80 object-cover shadow-md"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#1A1918]/20 bg-white/60 text-[10px] text-[#736F6A]">
                    Sin foto
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#1A1918]/12 bg-white/90 px-3 py-2 text-xs font-medium text-[#1A1918] shadow-xs transition hover:-translate-y-0.5 hover:border-[#1A1918]/35">
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Subiendo...' : 'Subir foto'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {pImage && (
                  <button
                    type="button"
                    onClick={() => setPImage('')}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs text-[#736F6A]">
                  {categoryMode === 'preset'
                    ? 'Descripción (automática por categoría)'
                    : 'Descripción (nueva categoría)'}
                </label>
                {getCategoryDescription(pCategory) && (
                  <button
                    type="button"
                    onClick={() => setPDesc(getCategoryDescription(pCategory))}
                    className="text-[11px] font-medium text-[#736F6A] underline hover:text-[#1A1918]"
                  >
                    Restaurar base
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className={`w-full ${SURFACE_INPUT}`}
              />
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full rounded-full bg-[#1A1918] py-2.5 text-xs uppercase tracking-wider text-white shadow-[0_14px_30px_-10px_rgba(26,25,24,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar producto'}
            </button>
          </form>
        </div>
      )}
    
      {previewImage && (
        <div onClick={() => setPreviewImage(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-neutral-900">{previewImage.name}</p>
              <button type="button" onClick={() => setPreviewImage(null)} className="rounded-lg border px-3 py-1 text-xs text-neutral-700 hover:bg-neutral-100">Cerrar</button>
            </div>
            <img src={previewImage.src} alt={previewImage.name} className="max-h-[75vh] w-full rounded-xl bg-neutral-50 object-contain" />
          </div>
        </div>
      )}
      </div>
      
    
);
}
