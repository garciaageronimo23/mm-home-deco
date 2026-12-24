'use client';

import { useEffect, useRef, useState } from 'react';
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
    'Platos de sitio descartables redondos de 34 cm en papel obra 80 gr FSC, con estampas exclusivas para vestir la mesa con calidez y armonía.',
  'portacubiertos':
    'Portacubiertos descartables diseñados para presentar cubiertos y servilletas con prolijidad en reuniones, eventos y uso diario.',
  'servilletas':
    'Servilletas descartables con estampas coordinadas para acompañar cada ocasión, pensadas para combinar con nuestras líneas de mesa.',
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

export default function AdminPage() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'productos' | 'pedidos' | 'config'>('productos');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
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

  const categoryMenuRef = useRef<HTMLDivElement>(null);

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
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);
    if (prodErr) console.error('Error cargando productos:', prodErr);
    if (prods) setProducts(prods);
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
    const finalCategory = categoryMode === 'preset' ? matchedPreset || trimmedCategory : trimmedCategory;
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
    await loadAll();
  };

  const adjustStock = async (p: Product, delta: number) => {
    const nextStock = Math.max(0, p.stock + delta);
    const { error } = await supabase.from('products').update({ stock: nextStock }).eq('id', p.id);
    if (error) alert(`Error al actualizar stock: ${error.message}`);
    else loadAll();
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('¿Eliminar este producto?')) return;
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) alert(`Error al eliminar: ${error.message}`);
    else loadAll();
  };

  const updateOrderStatus = async (order: Order, nextStatus: Order['status']) => {
    if (nextStatus === 'cancelado') {
      if (!confirm('¿Cancelar el pedido y reponer el stock automáticamente?')) return;
      await supabase.rpc('cancel_order_and_restock', { p_order_id: order.id });
    } else {
      await supabase.from('orders').update({ status: nextStatus }).eq('id', order.id);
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
    else alert('Configuración guardada.');
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EC] text-sm text-[#6E665E]">
        Cargando...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EC] px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-[#E4DDD2] bg-white p-8 shadow-sm"
        >
          <div className="mb-6 text-center">
            <h1 className="font-serif text-2xl text-[#262320]">Panel de Stock</h1>
            <p className="mt-1 text-xs uppercase tracking-widest text-[#6E665E]">
              María Medina Home &amp; Deco
            </p>
          </div>
          {authError && (
            <p className="mb-4 rounded-lg bg-red-50 p-2.5 text-center text-xs text-red-700">
              {authError}
            </p>
          )}
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="mt-2 w-full rounded-full bg-[#1F1C1A] py-2.5 text-xs uppercase tracking-widest text-white hover:bg-[#383430]"
            >
              Ingresar
            </button>
          </div>
          <Link
            href="/"
            className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#6E665E] hover:text-[#262320]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a la tienda
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F2EC] text-[#262320]">
      <header className="border-b border-[#E4DDD2] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="shrink-0 rounded-full border border-[#D8CFC2] p-2 text-[#6E665E] hover:border-[#1F1C1A] hover:text-[#262320]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-xl text-[#262320]">Panel de Stock</h1>
              <p className="truncate text-[11px] text-[#6E665E]">{session.user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-1.5 text-xs text-[#262320] hover:border-[#1F1C1A]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            onClick={() => setTab('productos')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'productos'
                ? 'border-[#1F1C1A] bg-[#1F1C1A] text-white'
                : 'border-[#D8CFC2] bg-white text-[#6E665E] hover:text-[#262320]'
            }`}
          >
            <Package className="h-4 w-4" />
            Productos ({products.length})
          </button>
          <button
            onClick={() => setTab('pedidos')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'pedidos'
                ? 'border-[#1F1C1A] bg-[#1F1C1A] text-white'
                : 'border-[#D8CFC2] bg-white text-[#6E665E] hover:text-[#262320]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Pedidos ({orders.length})
          </button>
          <button
            onClick={() => setTab('config')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'config'
                ? 'border-[#1F1C1A] bg-[#1F1C1A] text-white'
                : 'border-[#D8CFC2] bg-white text-[#6E665E] hover:text-[#262320]'
            }`}
          >
            <SettingsIcon className="h-4 w-4" />
            Alias / WhatsApp
          </button>
        </div>

        {tab === 'productos' && (
          <div>
            <div className="mb-4 flex justify-end">
              <button
                onClick={openNewProduct}
                className="flex items-center gap-2 rounded-full bg-[#1F1C1A] px-4 py-2 text-xs uppercase tracking-wider text-white hover:bg-[#383430]"
              >
                <Plus className="h-4 w-4" />
                Nuevo producto
              </button>
            </div>

            {products.length === 0 ? (
              <div className="rounded-2xl border border-[#E4DDD2] bg-white py-10 text-center text-sm text-[#6E665E]">
                Todavía no hay productos cargados.
              </div>
            ) : (
              <>
                {/* Celular: tarjetas apiladas sin scroll horizontal */}
                <div className="space-y-3 md:hidden">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-[#E4DDD2] bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="h-14 w-14 shrink-0 rounded-xl border border-[#E4DDD2] object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EC] text-[10px] text-[#6E665E]">
                            Sin foto
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] uppercase tracking-[0.18em] text-[#6E665E]">
                            {p.category}
                          </p>
                          <h3 className="truncate font-serif text-base text-[#262320]">
                            {p.name}
                          </h3>
                          <p className="text-xs text-[#6E665E]">{p.unit_label}</p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#ECE6DC] pt-3 text-xs">
                        <div>
                          <span className="text-[#6E665E]">Precio: </span>
                          <span className="text-sm font-semibold text-[#262320]">
                            {formatPrice(p.price)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustStock(p, -1)}
                            aria-label="Restar stock"
                            className="rounded-full border border-[#D8CFC2] bg-[#FAF8F5] p-1.5 text-[#262320] hover:border-[#1F1C1A]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className={`min-w-14 text-center text-xs font-semibold ${
                              p.stock <= 0
                                ? 'text-red-600'
                                : p.stock <= 5
                                ? 'text-amber-700'
                                : 'text-[#4E5B4C]'
                            }`}
                          >
                            {p.stock} packs
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStock(p, 1)}
                            aria-label="Sumar stock"
                            className="rounded-full border border-[#D8CFC2] bg-[#FAF8F5] p-1.5 text-[#262320] hover:border-[#1F1C1A]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="flex-1 rounded-full border border-[#D8CFC2] bg-[#FAF8F5] py-2 text-xs font-medium text-[#262320] hover:border-[#1F1C1A]"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="flex items-center justify-center gap-1 rounded-full border border-red-200 bg-red-50/70 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Escritorio: tabla completa */}
                <div className="hidden overflow-hidden rounded-2xl border border-[#E4DDD2] bg-white md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E4DDD2] bg-[#FAF8F5] text-xs uppercase tracking-wider text-[#6E665E]">
                      <tr>
                        <th className="px-4 py-3">Producto</th>
                        <th className="px-4 py-3">Categoría</th>
                        <th className="px-4 py-3">Precio</th>
                        <th className="px-4 py-3">Stock (packs)</th>
                        <th className="px-4 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE2]">
                      {products.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {p.image_url ? (
                                <img
                                  src={p.image_url}
                                  alt={p.name}
                                  className="h-10 w-10 rounded-lg border border-[#E4DDD2] object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F5F2EC] text-[10px] text-[#6E665E]">
                                  Sin foto
                                </div>
                              )}
                              <div>
                                <div className="font-medium text-[#262320]">{p.name}</div>
                                <div className="text-xs text-[#6E665E]">{p.unit_label}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6E665E]">{p.category}</td>
                          <td className="px-4 py-3 font-medium text-[#262320]">
                            {formatPrice(p.price)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => adjustStock(p, -1)}
                                className="rounded-full border border-[#D8CFC2] bg-[#FAF8F5] p-1 hover:border-[#1F1C1A]"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span
                                className={`min-w-8 text-center font-semibold ${
                                  p.stock <= 0
                                    ? 'text-red-600'
                                    : p.stock <= 5
                                    ? 'text-amber-700'
                                    : 'text-[#4E5B4C]'
                                }`}
                              >
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustStock(p, 1)}
                                className="rounded-full border border-[#D8CFC2] bg-[#FAF8F5] p-1 hover:border-[#1F1C1A]"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                className="rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-2.5 py-1 text-xs hover:border-[#1F1C1A]"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteProduct(p.id)}
                                className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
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
              <div className="rounded-2xl border border-[#E4DDD2] bg-white py-12 text-center text-sm text-[#6E665E]">
                Todavía no hay pedidos registrados.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#E4DDD2] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECE6DC] pb-3">
                    <div>
                      <p className="font-serif text-lg text-[#262320]">
                        Pedido #{order.order_number} · {order.customer_name}
                      </p>
                      <p className="text-xs text-[#6E665E]">
                        {new Date(order.created_at).toLocaleString('es-AR')} ·{' '}
                        {order.delivery_method}
                        {order.delivery_address ? ` (${order.delivery_address})` : ''} ·{' '}
                        {order.payment_method}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold text-[#262320]">
                        {formatPrice(order.total)}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateOrderStatus(order, e.target.value as Order['status'])
                        }
                        className="rounded-full border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-1 text-xs capitalize text-[#262320]"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="confirmado">Confirmado</option>
                        <option value="entregado">Entregado</option>
                        <option value="cancelado">Cancelado (reponer stock)</option>
                      </select>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-[#262320]">
                    {order.order_items?.map((item) => (
                      <li key={item.id}>
                        • {item.quantity}x {item.product_name} ({formatPrice(item.unit_price)})
                      </li>
                    ))}
                  </ul>
                  {order.notes && (
                    <p className="mt-2 rounded-lg bg-[#F5F2EC] px-3 py-2 text-xs text-[#6E665E]">
                      Notas: {order.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'config' && (
          <form
            onSubmit={saveSettings}
            className="max-w-lg space-y-4 rounded-2xl border border-[#E4DDD2] bg-white p-6"
          >
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                WhatsApp (sin +, ej: 5493814012139)
              </label>
              <input
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                Instagram
              </label>
              <input
                value={settings.instagram}
                onChange={(e) => setSettings({ ...settings, instagram: e.target.value })}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                Alias para transferencias
              </label>
              <input
                value={settings.bank_alias || ''}
                onChange={(e) => setSettings({ ...settings, bank_alias: e.target.value })}
                placeholder="Ej: mariamedina.deco"
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[#6E665E]">
                CBU / CVU
              </label>
              <input
                value={settings.bank_cbu || ''}
                onChange={(e) => setSettings({ ...settings, bank_cbu: e.target.value })}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320]"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-full bg-[#1F1C1A] px-5 py-2.5 text-xs uppercase tracking-wider text-white hover:bg-[#383430]"
            >
              <Save className="h-4 w-4" />
              Guardar cambios
            </button>
          </form>
        )}
      </div>

      {/* Modal agregar/editar producto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={saveProduct}
            className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[#E4DDD2] bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl text-[#262320]">
                {editingId ? 'Editar producto' : 'Nuevo producto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-[#6E665E] hover:bg-[#F5F2EC] hover:text-[#262320]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#6E665E]">Nombre *</label>
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Ej: Plato de sitio Hongos"
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="relative" ref={categoryMenuRef}>
              <label className="mb-1 block text-xs text-[#6E665E]">Categoría</label>
              <button
                type="button"
                onClick={() => setCategoryMenuOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-left text-sm text-[#262320] hover:border-[#1F1C1A]"
              >
                <span className="truncate">
                  {categoryMode === 'custom'
                    ? pCategory || 'Nueva categoría...'
                    : pCategory || 'Seleccionar categoría'}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#6E665E] transition ${
                    categoryMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {categoryMenuOpen && (
                <div className="absolute left-0 right-0 z-20 mt-1 overflow-hidden rounded-xl border border-[#D8CFC2] bg-white shadow-lg">
                  {PRESET_CATEGORIES.map((preset) => {
                    const active = categoryMode === 'preset' && pCategory === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => selectPresetCategory(preset)}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition ${
                          active
                            ? 'bg-[#1F1C1A] font-medium text-white'
                            : 'text-[#262320] hover:bg-[#F5F2EC]'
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
                    className={`flex w-full items-center gap-1.5 border-t border-[#ECE6DC] px-3.5 py-2.5 text-left text-xs font-medium transition ${
                      categoryMode === 'custom'
                        ? 'bg-[#1F1C1A] text-white'
                        : 'bg-[#FAF8F5] text-[#262320] hover:bg-[#F5F2EC]'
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
                  className="mt-2 w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#6E665E]">
                  Unidades por pack
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  list="pack-qty-options"
                  value={pPackQty}
                  onChange={(e) => setPPackQty(e.target.value)}
                  placeholder="Elegí o escribí"
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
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
                      className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                        Number(pPackQty) === presetQty
                          ? 'border-[#1F1C1A] bg-[#1F1C1A] text-white'
                          : 'border-[#E4DDD2] bg-[#FAF8F5] text-[#6E665E] hover:text-[#262320]'
                      }`}
                    >
                      {presetQty === 1 ? '1u' : `x${presetQty}`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#6E665E]">Precio del pack ($) *</label>
                <input
                  type="number"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#6E665E]">Stock (cantidad de packs) *</label>
              <input
                type="number"
                required
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#6E665E]">Foto del producto</label>
              <div className="flex items-center gap-3">
                {pImage ? (
                  <img
                    src={pImage}
                    alt="Vista previa"
                    className="h-16 w-16 rounded-lg border border-[#E4DDD2] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-[#D8CFC2] bg-[#F5F2EC] text-[10px] text-[#6E665E]">
                    Sin foto
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#262320] hover:border-[#1F1C1A]">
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
                <label className="text-xs text-[#6E665E]">
                  {categoryMode === 'preset'
                    ? 'Descripción (automática por categoría)'
                    : 'Descripción (nueva categoría)'}
                </label>
                {getCategoryDescription(pCategory) && (
                  <button
                    type="button"
                    onClick={() => setPDesc(getCategoryDescription(pCategory))}
                    className="text-[11px] font-medium text-[#6E665E] underline hover:text-[#262320]"
                  >
                    Restaurar base
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#262320] focus:border-[#1F1C1A] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full rounded-full bg-[#1F1C1A] py-2.5 text-xs uppercase tracking-wider text-white hover:bg-[#383430] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar producto'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
