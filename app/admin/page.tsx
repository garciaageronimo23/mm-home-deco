'use client';

import { useEffect, useState } from 'react';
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
  const [pCategory, setPCategory] = useState('Platos de sitio');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pPackQty, setPPackQty] = useState('6');
  const [pStock, setPStock] = useState('10');
  const [pImage, setPImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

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
    setEditingId(null);
    setPName('');
    setPCategory('Platos de sitio');
    setPDesc('');
    setPPrice('');
    setPPackQty('6');
    setPStock('10');
    setPImage('');
    setModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingId(p.id);
    setPName(p.name);
    setPCategory(p.category || 'Platos de sitio');
    setPDesc(p.description || '');
    setPPrice(String(p.price));
    const match = (p.unit_label || '').match(/\d+/);
    setPPackQty(match ? match[0] : '1');
    setPStock(String(p.stock));
    setPImage(p.image_url || '');
    setModalOpen(true);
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

    const payload = {
      name: pName.trim(),
      category: pCategory.trim() || 'Platos de sitio',
      description: pDesc.trim(),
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
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-neutral-500">
        Cargando...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm"
        >
          <div className="mb-6 text-center">
            <h1 className="font-serif text-2xl">Panel de Stock</h1>
            <p className="mt-1 text-xs uppercase tracking-widest text-neutral-500">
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
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="mt-2 w-full rounded-full bg-neutral-900 py-2.5 text-xs uppercase tracking-widest text-white hover:bg-neutral-800"
            >
              Ingresar
            </button>
          </div>
          <Link
            href="/"
            className="mt-6 flex items-center justify-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a la tienda
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-neutral-900">
      <header className="border-b border-dotted border-neutral-300 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-full border border-neutral-300 p-2 text-neutral-600 hover:border-neutral-900 hover:text-neutral-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-xl">Panel de Stock</h1>
              <p className="text-[11px] text-neutral-500">{session.user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 text-xs text-neutral-700 hover:border-neutral-900"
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
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            <Package className="h-4 w-4" />
            Productos ({products.length})
          </button>
          <button
            onClick={() => setTab('pedidos')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'pedidos'
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Pedidos ({orders.length})
          </button>
          <button
            onClick={() => setTab('config')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'config'
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-300 bg-white text-neutral-700'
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
                className="flex items-center gap-2 rounded-full bg-neutral-900 px-4 py-2 text-xs uppercase tracking-wider text-white hover:bg-neutral-800"
              >
                <Plus className="h-4 w-4" />
                Nuevo producto
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Precio</th>
                    <th className="px-4 py-3">Stock (packs)</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-neutral-500">
                        Todavía no hay productos cargados.
                      </td>
                    </tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.name}
                                className="h-10 w-10 rounded-lg object-cover border border-neutral-200"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-[10px] text-neutral-400">
                                Sin foto
                              </div>
                            )}
                            <div>
                              <div className="font-medium">{p.name}</div>
                              <div className="text-xs text-neutral-500">{p.unit_label}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600">{p.category}</td>
                        <td className="px-4 py-3 font-medium">{formatPrice(p.price)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => adjustStock(p, -1)}
                              className="rounded-full border border-neutral-300 p-1 hover:bg-neutral-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span
                              className={`min-w-8 text-center font-semibold ${
                                p.stock <= 0
                                  ? 'text-red-600'
                                  : p.stock <= 5
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {p.stock}
                            </span>
                            <button
                              onClick={() => adjustStock(p, 1)}
                              className="rounded-full border border-neutral-300 p-1 hover:bg-neutral-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openEditProduct(p)}
                              className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:border-neutral-900"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => deleteProduct(p.id)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'pedidos' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white py-12 text-center text-sm text-neutral-500">
                Todavía no hay pedidos registrados.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dotted border-neutral-200 pb-3">
                    <div>
                      <p className="font-serif text-lg">
                        Pedido #{order.order_number} · {order.customer_name}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {new Date(order.created_at).toLocaleString('es-AR')} ·{' '}
                        {order.delivery_method}
                        {order.delivery_address ? ` (${order.delivery_address})` : ''} ·{' '}
                        {order.payment_method}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold">{formatPrice(order.total)}</span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateOrderStatus(order, e.target.value as Order['status'])
                        }
                        className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs capitalize"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="confirmado">Confirmado</option>
                        <option value="entregado">Entregado</option>
                        <option value="cancelado">Cancelado (reponer stock)</option>
                      </select>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-neutral-700">
                    {order.order_items?.map((item) => (
                      <li key={item.id}>
                        • {item.quantity}x {item.product_name} ({formatPrice(item.unit_price)})
                      </li>
                    ))}
                  </ul>
                  {order.notes && (
                    <p className="mt-2 rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-neutral-600">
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
            className="max-w-lg space-y-4 rounded-2xl border border-neutral-200 bg-white p-6"
          >
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                WhatsApp (sin +, ej: 5493814012139)
              </label>
              <input
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                Instagram
              </label>
              <input
                value={settings.instagram}
                onChange={(e) => setSettings({ ...settings, instagram: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                Alias para transferencias
              </label>
              <input
                value={settings.bank_alias || ''}
                onChange={(e) => setSettings({ ...settings, bank_alias: e.target.value })}
                placeholder="Ej: mariamedina.deco"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                CBU / CVU
              </label>
              <input
                value={settings.bank_cbu || ''}
                onChange={(e) => setSettings({ ...settings, bank_cbu: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-xs uppercase tracking-wider text-white hover:bg-neutral-800"
            >
              <Save className="h-4 w-4" />
              Guardar cambios
            </button>
          </form>
        )}
      </div>

      {/* Modal agregar/editar producto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={saveProduct}
            className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl">
                {editingId ? 'Editar producto' : 'Nuevo producto'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs text-neutral-600">Nombre *</label>
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Ej: Plato de sitio Hongos"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-neutral-600">Categoría</label>
                <input
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  placeholder="Platos de sitio"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-600">
                  Unidades por pack
                </label>
                <select
                  value={PACK_OPTIONS.includes(Number(pPackQty)) ? pPackQty : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setPPackQty(e.target.value);
                  }}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {PACK_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? '1 unidad' : `Pack x ${n}`}
                    </option>
                  ))}
                  <option value="custom">Otra cantidad</option>
                </select>
                {!PACK_OPTIONS.includes(Number(pPackQty)) && (
                  <input
                    type="number"
                    min={1}
                    value={pPackQty}
                    onChange={(e) => setPPackQty(e.target.value)}
                    placeholder="Ej: 15"
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-neutral-600">Precio del pack (\$) *</label>
                <input
                  type="number"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-600">Stock (cantidad de packs) *</label>
                <input
                  type="number"
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-neutral-600">Foto del producto</label>
              <div className="flex items-center gap-3">
                {pImage ? (
                  <img
                    src={pImage}
                    alt="Vista previa"
                    className="h-16 w-16 rounded-lg border border-neutral-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50 text-[10px] text-neutral-400">
                    Sin foto
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:border-neutral-900">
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
              <label className="mb-1 block text-xs text-neutral-600">Descripción (opcional)</label>
              <textarea
                rows={2}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full rounded-full bg-neutral-900 py-2.5 text-xs uppercase tracking-wider text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar producto'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}


