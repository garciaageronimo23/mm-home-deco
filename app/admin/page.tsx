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
  AlertCircle,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';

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

type ProductStatusFilter = 'all' | 'active' | 'inactive' | 'out-of-stock' | 'price-review';
type SortOrder = 'newest' | 'oldest' | 'name-asc' | 'stock-desc' | 'stock-asc';
type ToastMessage = { message: string; type: 'success' | 'error' };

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
  'rounded-2xl border border-[#E7E3DD] bg-white';

const SURFACE_INPUT =
  'rounded-lg border border-[#D8D3CB] bg-white px-3 py-2 text-sm text-[#1A1918] transition-colors focus:border-[#1A1918] focus:outline-none focus:ring-2 focus:ring-[#1A1918]/10';

const NUMBER_INPUT_STEPPERS =
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);

  const [bulkCategory, setBulkCategory] = useState('Platos de sitio');
  const [sortOrder, setSortOrder] = useState<SortOrder>('oldest');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'productos' | 'pedidos' | 'config'>('productos');
  const [products, setProducts] = useState<Product[]>([]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [busyProductIds, setBusyProductIds] = useState<string[]>([]);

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
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const categoryMenuRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string, type: ToastMessage['type'] = 'success') => {
    setToast({ message, type });
  };

  const setProductsBusy = (ids: string[], busy: boolean) => {
    setBusyProductIds((current) =>
      busy
        ? Array.from(new Set([...current, ...ids]))
        : current.filter((id) => !ids.includes(id))
    );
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
      setSelectedProductIds((current) =>
        current.filter((id) => prods.some((product) => product.id === id))
      );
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

  const stats = useMemo(
    () => ({
      activeSkus: products.filter((product) => product.active).length,
      totalPacks: products.reduce((total, product) => total + Math.max(0, product.stock), 0),
      outOfStock: products.filter((product) => product.stock === 0).length,
      priceReview: products.filter((product) => product.price <= 0).length,
    }),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        categoryFilter === 'Todas' || product.category === categoryFilter;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        (product.category || '').toLowerCase().includes(q) ||
        (product.unit_label || '').toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && product.active) ||
        (statusFilter === 'inactive' && !product.active) ||
        (statusFilter === 'out-of-stock' && product.stock === 0) ||
        (statusFilter === 'price-review' && product.price <= 0);
      return matchesCategory && matchesSearch && matchesStatus;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const sortedProducts = useMemo(
    () =>
      [...filteredProducts].sort((a, b) => {
        if (sortOrder === 'newest') return Number(b.id) - Number(a.id);
        if (sortOrder === 'name-asc') return a.name.localeCompare(b.name, 'es');
        if (sortOrder === 'stock-desc') return b.stock - a.stock;
        if (sortOrder === 'stock-asc') return a.stock - b.stock;
        return Number(a.id) - Number(b.id);
      }),
    [filteredProducts, sortOrder]
  );

  const applyBulkPrice = async () => {
    const parsed = Number(bulkPrice);
    if (!Number.isFinite(parsed) || parsed < 0) {
      showToast('Ingresá un precio válido.', 'error');
      return;
    }
    setBulkSaving(true);
    try {
      const { error } = await supabase
        .from('products')
        .update({ price: parsed })
        .eq('category', bulkCategory);
      if (error) {
        showToast(`No se pudo actualizar el precio: ${error.message}`, 'error');
      } else {
        setProducts((current) =>
          current.map((product) =>
            product.category === bulkCategory ? { ...product, price: parsed } : product
          )
        );
        showToast(
          `Precio actualizado para ${bulkCategory}: ${parsed.toLocaleString('es-AR')}.`
        );
        setBulkPrice('');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error inesperado.';
      showToast(`No se pudo actualizar el precio: ${message}`, 'error');
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleProductSelection = (id: string, selected: boolean) => {
    setSelectedProductIds((current) =>
      selected ? Array.from(new Set([...current, id])) : current.filter((item) => item !== id)
    );
  };

  const toggleVisibleSelection = (selected: boolean) => {
    const visibleIds = sortedProducts.map((product) => product.id);
    setSelectedProductIds((current) =>
      selected
        ? Array.from(new Set([...current, ...visibleIds]))
        : current.filter((id) => !visibleIds.includes(id))
    );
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
    const currentProduct = products.find((product) => product.id === p.id) ?? p;
    if (!Number.isFinite(nextValue) || nextValue < 0) {
      setStockDrafts((current) => ({ ...current, [p.id]: String(currentProduct.stock) }));
      showToast('Ingresá un número de packs válido.', 'error');
      return;
    }
    const nextStock = Math.max(0, Math.round(nextValue));
    if (nextStock === currentProduct.stock || busyProductIds.includes(p.id)) {
      setStockDrafts((current) => ({ ...current, [p.id]: String(currentProduct.stock) }));
      return;
    }
    setProductsBusy([p.id], true);
    setProducts((current) =>
      current.map((product) =>
        product.id === p.id ? { ...product, stock: nextStock } : product
      )
    );
    setStockDrafts((current) => ({ ...current, [p.id]: String(nextStock) }));

    const rollback = () => {
      setProducts((current) =>
        current.map((product) =>
          product.id === p.id ? { ...product, stock: currentProduct.stock } : product
        )
      );
      setStockDrafts((current) => ({
        ...current,
        [p.id]: String(currentProduct.stock),
      }));
    };

    try {
      const { error } = await supabase
        .from('products')
        .update({ stock: nextStock })
        .eq('id', p.id);
      if (error) {
        rollback();
        showToast(`No se pudo guardar el stock. Se restauró a ${currentProduct.stock}.`, 'error');
        return;
      }
      showToast(`Stock de "${p.name}" actualizado a ${nextStock} packs.`);
    } catch (error) {
      rollback();
      const message = error instanceof Error ? error.message : 'Error inesperado.';
      showToast(`No se pudo guardar el stock: ${message}. Se restauró el valor anterior.`, 'error');
    } finally {
      setProductsBusy([p.id], false);
    }
  };

  const adjustStock = async (p: Product, delta: number) => {
    const currentProduct = products.find((product) => product.id === p.id) ?? p;
    const draft = stockDrafts[p.id];
    const parsedDraft = draft === undefined ? currentProduct.stock : Number(draft);
    const baseStock =
      draft !== undefined &&
      draft.trim() !== '' &&
      Number.isFinite(parsedDraft) &&
      parsedDraft >= 0
        ? Math.max(0, Math.round(parsedDraft))
        : currentProduct.stock;
    if (delta < 0 && baseStock === 0) {
      setStockDrafts((current) => ({
        ...current,
        [p.id]: String(currentProduct.stock),
      }));
      showToast(`"${p.name}" ya está sin stock.`);
      return;
    }
    await setExactStock(currentProduct, baseStock + delta);
  };

  const saveStockDraft = async (p: Product) => {
    const currentProduct = products.find((product) => product.id === p.id) ?? p;
    const draft = stockDrafts[p.id] ?? String(currentProduct.stock);
    const nextValue = Number(draft);
    if (!draft.trim() || !Number.isFinite(nextValue) || nextValue < 0) {
      setStockDrafts((current) => ({
        ...current,
        [p.id]: String(currentProduct.stock),
      }));
      showToast('Ingresá un número de packs válido. Se restauró el valor anterior.', 'error');
      return;
    }
    await setExactStock(currentProduct, nextValue);
  };

  const applyBulkStock = async (delta: number) => {
    const changes = products
      .filter((product) => selectedProductIds.includes(product.id))
      .map((product) => ({
        id: product.id,
        name: product.name,
        previousStock: product.stock,
        nextStock: Math.max(0, product.stock + delta),
      }))
      .filter((change) => change.nextStock !== change.previousStock);
    if (changes.length === 0) {
      showToast('No hay cambios de stock para aplicar a la selección.');
      return;
    }

    const ids = changes.map((change) => change.id);
    setProductsBusy(ids, true);
    setProducts((current) =>
      current.map((product) => {
        const change = changes.find((item) => item.id === product.id);
        return change ? { ...product, stock: change.nextStock } : product;
      })
    );
    setStockDrafts((current) => {
      const nextDrafts = { ...current };
      changes.forEach((change) => {
        nextDrafts[change.id] = String(change.nextStock);
      });
      return nextDrafts;
    });

    const results = await Promise.all(
      changes.map(async (change) => {
        try {
          const { error } = await supabase
            .from('products')
            .update({ stock: change.nextStock })
            .eq('id', change.id);
          return { change, message: error?.message ?? null };
        } catch (error) {
          return {
            change,
            message: error instanceof Error ? error.message : 'Error inesperado.',
          };
        }
      })
    );
    const failed = results.filter((result) => result.message !== null);
    if (failed.length > 0) {
      const failedById = new Map(failed.map((result) => [result.change.id, result.change]));
      setProducts((current) =>
        current.map((product) => {
          const failedChange = failedById.get(product.id);
          return failedChange ? { ...product, stock: failedChange.previousStock } : product;
        })
      );
      setStockDrafts((current) => {
        const nextDrafts = { ...current };
        failed.forEach(({ change }) => {
          nextDrafts[change.id] = String(change.previousStock);
        });
        return nextDrafts;
      });
      const succeeded = changes.length - failed.length;
      showToast(
        `${succeeded} producto(s) actualizado(s); ${failed.length} no se guardaron y se revirtieron. ${failed[0].message}`,
        'error'
      );
    } else {
      showToast(`Stock actualizado en ${changes.length} producto(s).`);
    }
    setProductsBusy(ids, false);
  };

  const applyBulkAvailability = async (active: boolean) => {
    const changes = products
      .filter((product) => selectedProductIds.includes(product.id) && product.active !== active)
      .map((product) => ({
        id: product.id,
        previousActive: product.active,
      }));
    if (changes.length === 0) {
      showToast('La selección ya tiene esa disponibilidad.');
      return;
    }

    const ids = changes.map((change) => change.id);
    setProductsBusy(ids, true);
    setProducts((current) =>
      current.map((product) =>
        ids.includes(product.id) ? { ...product, active } : product
      )
    );
    const results = await Promise.all(
      changes.map(async (change) => {
        try {
          const { error } = await supabase
            .from('products')
            .update({ active })
            .eq('id', change.id);
          return { change, message: error?.message ?? null };
        } catch (error) {
          return {
            change,
            message: error instanceof Error ? error.message : 'Error inesperado.',
          };
        }
      })
    );
    const failed = results.filter((result) => result.message !== null);
    if (failed.length > 0) {
      const failedById = new Map(failed.map((result) => [result.change.id, result.change]));
      setProducts((current) =>
        current.map((product) => {
          const failedChange = failedById.get(product.id);
          return failedChange
            ? { ...product, active: failedChange.previousActive }
            : product;
        })
      );
      const succeeded = changes.length - failed.length;
      showToast(
        `${succeeded} producto(s) actualizado(s); ${failed.length} no se guardaron y se revirtieron. ${failed[0].message}`,
        'error'
      );
    } else {
      showToast(
        `${active ? 'Disponibilidad activada' : 'Disponibilidad pausada'} en ${changes.length} producto(s).`
      );
    }
    setProductsBusy(ids, false);
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('¿Eliminar este producto?')) return;
    setProductsBusy([id], true);
    const { error } = await supabase.from('products').delete().eq('id', id);
    setProductsBusy([id], false);
    if (error) {
      alert(`Error al eliminar: ${error.message}`);
    } else {
      setSelectedProductIds((current) => current.filter((productId) => productId !== id));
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
    if (stock !== 0) return null;
    return (
      <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">
        Sin stock
      </span>
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] p-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-14 animate-pulse rounded-xl border border-[#E7E3DD] bg-white" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl border border-[#E7E3DD] bg-white" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] px-4">
        <form onSubmit={handleLogin} className={`w-full max-w-sm space-y-4 p-6 ${SURFACE_CARD}`}>
          <div className="border-b border-[#E7E3DD] pb-4 text-center">
            <h1 className="font-serif text-2xl text-[#1A1918]">Panel de Stock</h1>
            <p className="mt-1 text-xs uppercase tracking-widest text-[#736F6A]">
              MM Home &amp; Deco
            </p>
          </div>
          {authError && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-center text-xs text-red-700">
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
              className="mt-2 w-full rounded-lg bg-[#1A1918] py-2.5 text-xs font-medium uppercase tracking-widest text-white transition-colors hover:bg-[#32302D]"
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

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F6F3] text-[#1A1918]">

      {/* Toast flotante */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-[#D8D3CB] bg-white text-[#1A1918]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-[#E7E3DD] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Volver a la tienda"
              className="shrink-0 rounded-lg border border-[#D8D3CB] p-2 text-[#736F6A] transition-colors hover:text-[#1A1918]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[#1A1918]">MM Home &amp; Deco</h1>
              <p className="truncate text-[11px] text-[#736F6A]">{session.user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs text-[#1A1918] transition-colors hover:bg-[#F7F6F3]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-center gap-1 border-b border-[#E7E3DD]">
          <button
            onClick={() => setTab('productos')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors ${
              tab === 'productos'
                ? 'border-[#1A1918] font-medium text-[#1A1918]'
                : 'border-transparent text-[#736F6A] hover:text-[#1A1918]'
            }`}
          >
            <Package className="h-4 w-4" />
            Productos ({products.length})
          </button>
          <button
            onClick={() => setTab('pedidos')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors ${
              tab === 'pedidos'
                ? 'border-[#1A1918] font-medium text-[#1A1918]'
                : 'border-transparent text-[#736F6A] hover:text-[#1A1918]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Pedidos ({orders.length})
          </button>
          <button
            onClick={() => setTab('config')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors ${
              tab === 'config'
                ? 'border-[#1A1918] font-medium text-[#1A1918]'
                : 'border-transparent text-[#736F6A] hover:text-[#1A1918]'
            }`}
          >
            <SettingsIcon className="h-4 w-4" />
            Alias / WhatsApp
          </button>
        </div>

        {tab === 'productos' && (
          <section className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className={`${SURFACE_CARD} p-4`}>
                <p className="text-xs text-[#736F6A]">SKUs activos</p>
                <p className="mt-3 text-2xl font-semibold tabular-nums">{stats.activeSkus}</p>
              </div>
              <div className={`${SURFACE_CARD} p-4`}>
                <p className="text-xs text-[#736F6A]">Total packs en stock</p>
                <p className="mt-3 text-2xl font-semibold tabular-nums">{stats.totalPacks}</p>
              </div>
              <button
                type="button"
                aria-pressed={statusFilter === 'out-of-stock'}
                onClick={() =>
                  setStatusFilter((current) =>
                    current === 'out-of-stock' ? 'all' : 'out-of-stock'
                  )
                }
                className={`rounded-2xl border bg-white p-4 text-left transition-colors hover:border-[#1A1918] ${
                  statusFilter === 'out-of-stock'
                    ? 'border-[#1A1918]'
                    : 'border-[#E7E3DD]'
                }`}
              >
                <span className="text-xs text-[#736F6A]">Sin stock</span>
                <span className="mt-3 block text-2xl font-semibold tabular-nums">
                  {stats.outOfStock}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'price-review'}
                onClick={() =>
                  setStatusFilter((current) =>
                    current === 'price-review' ? 'all' : 'price-review'
                  )
                }
                className={`rounded-2xl border bg-white p-4 text-left transition-colors hover:border-[#1A1918] ${
                  statusFilter === 'price-review'
                    ? 'border-[#1A1918]'
                    : 'border-[#E7E3DD]'
                }`}
              >
                <span className="text-xs text-[#736F6A]">Precio $0 / revisar</span>
                <span className="mt-3 block text-2xl font-semibold tabular-nums">
                  {stats.priceReview}
                </span>
              </button>
            </div>

            <div className={`${SURFACE_CARD} p-4`}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.5fr)_repeat(3,minmax(140px,1fr))_auto]">
                <label className="relative block">
                  <span className="sr-only">Buscar productos</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736F6A]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar producto..."
                    className={`w-full pl-9 ${SURFACE_INPUT}`}
                  />
                </label>
                <label>
                  <span className="sr-only">Filtrar por categoría</span>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className={`w-full ${SURFACE_INPUT}`}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Filtrar por estado</span>
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as ProductStatusFilter)
                    }
                    className={`w-full ${SURFACE_INPUT}`}
                  >
                    <option value="all">Todos los estados</option>
                    <option value="active">Activos</option>
                    <option value="inactive">Pausados</option>
                    <option value="out-of-stock">Sin stock</option>
                    <option value="price-review">Precio $0 / revisar</option>
                  </select>
                </label>
                <label>
                  <span className="sr-only">Ordenar productos por</span>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    className={`w-full ${SURFACE_INPUT}`}
                  >
                    <option value="oldest">Más antiguos</option>
                    <option value="newest">Más recientes</option>
                    <option value="name-asc">Nombre A–Z</option>
                    <option value="stock-desc">Mayor stock</option>
                    <option value="stock-asc">Menor stock</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={openNewProduct}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#1A1918] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#32302D]"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo producto
                </button>
              </div>
            </div>

            <div className={`${SURFACE_CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-end`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Precio general por categoría</p>
                <p className="mt-1 text-xs text-[#736F6A]">
                  Actualiza el precio de todos los productos de la categoría.
                </p>
              </div>
              <label className="w-full sm:w-52">
                <span className="mb-1 block text-xs text-[#736F6A]">Categoría</span>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className={`w-full ${SURFACE_INPUT}`}
                >
                  {categories
                    .filter((category) => category !== 'Todas')
                    .map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                </select>
              </label>
              <label className="w-full sm:w-40">
                <span className="mb-1 block text-xs text-[#736F6A]">Precio ($)</span>
                <input
                  type="number"
                  min={0}
                  value={bulkPrice}
                  onChange={(e) => setBulkPrice(e.target.value)}
                  placeholder="Ej: 45000"
                  className={`w-full ${NUMBER_INPUT_STEPPERS} ${SURFACE_INPUT}`}
                />
              </label>
              <button
                type="button"
                onClick={applyBulkPrice}
                disabled={bulkSaving || !bulkPrice}
                className="rounded-lg border border-[#D8D3CB] px-4 py-2 text-sm font-medium transition-colors hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {bulkSaving ? 'Aplicando...' : 'Aplicar precio'}
              </button>
            </div>

            {selectedProductIds.length > 0 && (
              <div className={`${SURFACE_CARD} flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between`}>
                <p className="text-sm font-medium">
                  {selectedProductIds.length} producto(s) seleccionado(s)
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyBulkStock(-1)}
                    disabled={selectedProductIds.some((id) => busyProductIds.includes(id))}
                    className="rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    − 1 pack
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkStock(1)}
                    disabled={selectedProductIds.some((id) => busyProductIds.includes(id))}
                    className="rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    + 1 pack
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkAvailability(true)}
                    disabled={selectedProductIds.some((id) => busyProductIds.includes(id))}
                    className="rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    Activar
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkAvailability(false)}
                    disabled={selectedProductIds.some((id) => busyProductIds.includes(id))}
                    className="rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    Pausar
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="rounded-lg px-3 py-2 text-xs text-[#736F6A] transition-colors hover:bg-[#F7F6F3] hover:text-[#1A1918]"
                  >
                    Quitar selección
                  </button>
                </div>
              </div>
            )}

            {sortedProducts.length === 0 ? (
              <div className={`${SURFACE_CARD} p-10 text-center`}>
                <p className="text-sm font-medium text-[#1A1918]">
                  {products.length === 0
                    ? 'Todavía no hay productos cargados.'
                    : 'No hay productos que coincidan con los filtros.'}
                </p>
                {products.length === 0 && (
                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="mt-4 rounded-lg bg-[#1A1918] px-4 py-2 text-sm text-white"
                  >
                    Crear primer producto
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {sortedProducts.map((product) => {
                    const isBusy = busyProductIds.includes(product.id);
                    return (
                      <article key={product.id} className={`${SURFACE_CARD} p-4`}>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={selectedProductIds.includes(product.id)}
                            onChange={(e) =>
                              toggleProductSelection(product.id, e.target.checked)
                            }
                            aria-label={`Seleccionar ${product.name}`}
                            className="mt-1 h-4 w-4 accent-[#1A1918]"
                          />
                          {product.image_url ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImage({ src: product.image_url, name: product.name })
                              }
                              className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg"
                              title="Ver imagen en grande"
                            >
                              <img
                                src={product.image_url}
                                alt={product.name}
                                className="h-12 w-12 object-cover"
                              />
                            </button>
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#F7F6F3] text-[10px] text-[#736F6A]">
                              Sin foto
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="truncate text-sm font-medium">{product.name}</h2>
                              {renderStockBadge(product.stock)}
                            </div>
                            <p className="mt-1 text-xs text-[#736F6A]">
                              {product.category} · {product.unit_label}
                            </p>
                            <p className="mt-1 text-xs text-[#736F6A]">
                              {product.active ? 'Activo' : 'Pausado'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E3DD] pt-3">
                          <div>
                            <p className="text-[11px] text-[#736F6A]">Precio</p>
                            <p className="text-sm font-medium tabular-nums">
                              {formatPrice(product.price)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => adjustStock(product, -1)}
                              aria-label={`Restar stock a ${product.name}`}
                              className="rounded-md border border-[#D8D3CB] p-2 transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              disabled={isBusy}
                              value={stockDrafts[product.id] ?? String(product.stock)}
                              onChange={(e) =>
                                setStockDrafts((current) => ({
                                  ...current,
                                  [product.id]: e.target.value,
                                }))
                              }
                              onBlur={() => saveStockDraft(product)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              aria-label={`Packs en stock de ${product.name}`}
                              className={`w-16 ${NUMBER_INPUT_STEPPERS} rounded-md border border-[#D8D3CB] px-2 py-2 text-center text-sm tabular-nums focus:border-[#1A1918] focus:outline-none`}
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => adjustStock(product, 1)}
                              aria-label={`Sumar stock a ${product.name}`}
                              className="rounded-md border border-[#D8D3CB] p-2 transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(product)}
                            className="flex-1 rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs transition-colors hover:bg-[#F7F6F3]"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => deleteProduct(product.id)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                          >
                            Eliminar
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className={`${SURFACE_CARD} hidden overflow-x-auto md:block`}>
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="border-b border-[#E7E3DD] bg-[#FAF9F7] text-xs text-[#736F6A]">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            checked={
                              sortedProducts.length > 0 &&
                              sortedProducts.every((product) =>
                                selectedProductIds.includes(product.id)
                              )
                            }
                            onChange={(e) => toggleVisibleSelection(e.target.checked)}
                            aria-label="Seleccionar todos los productos visibles"
                            className="h-4 w-4 accent-[#1A1918]"
                          />
                        </th>
                        <th className="px-4 py-3 font-medium">Producto</th>
                        <th className="px-4 py-3 font-medium">Categoría</th>
                        <th className="px-4 py-3 font-medium">Precio</th>
                        <th className="px-4 py-3 font-medium">Stock (packs)</th>
                        <th className="px-4 py-3 font-medium">Disponibilidad</th>
                        <th className="px-4 py-3 text-right font-medium">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E3DD]">
                      {sortedProducts.map((product) => {
                        const isBusy = busyProductIds.includes(product.id);
                        return (
                          <tr key={product.id} className="transition-colors hover:bg-[#FAF9F7]">
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                checked={selectedProductIds.includes(product.id)}
                                onChange={(e) =>
                                  toggleProductSelection(product.id, e.target.checked)
                                }
                                aria-label={`Seleccionar ${product.name}`}
                                className="h-4 w-4 accent-[#1A1918]"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {product.image_url ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewImage({
                                        src: product.image_url,
                                        name: product.name,
                                      })
                                    }
                                    className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg"
                                    title="Ver imagen en grande"
                                  >
                                    <img
                                      src={product.image_url}
                                      alt={product.name}
                                      className="h-10 w-10 object-cover"
                                    />
                                  </button>
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F7F6F3] text-[9px] text-[#736F6A]">
                                    Sin foto
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-medium">{product.name}</p>
                                  <p className="text-xs text-[#736F6A]">{product.unit_label}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#736F6A]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{product.category}</span>
                                {renderStockBadge(product.stock)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm tabular-nums">
                              {formatPrice(product.price)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => adjustStock(product, -1)}
                                  aria-label={`Restar stock a ${product.name}`}
                                  className="rounded-md border border-[#D8D3CB] p-1.5 transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  disabled={isBusy}
                                  value={stockDrafts[product.id] ?? String(product.stock)}
                                  onChange={(e) =>
                                    setStockDrafts((current) => ({
                                      ...current,
                                      [product.id]: e.target.value,
                                    }))
                                  }
                                  onBlur={() => saveStockDraft(product)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.currentTarget.blur();
                                  }}
                                  aria-label={`Packs en stock de ${product.name}`}
                                  className={`w-16 ${NUMBER_INPUT_STEPPERS} rounded-md border border-[#D8D3CB] px-2 py-1.5 text-center text-xs tabular-nums focus:border-[#1A1918] focus:outline-none`}
                                />
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => adjustStock(product, 1)}
                                  aria-label={`Sumar stock a ${product.name}`}
                                  className="rounded-md border border-[#D8D3CB] p-1.5 transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {product.active ? 'Activo' : 'Pausado'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditProduct(product)}
                                  className="rounded-lg border border-[#D8D3CB] px-3 py-1.5 text-xs transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => deleteProduct(product.id)}
                                  aria-label={`Eliminar ${product.name}`}
                                  className="rounded-lg border border-red-200 p-1.5 text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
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
          </section>
        )}

        {tab === 'pedidos' && (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className={`${SURFACE_CARD} p-10 text-center text-sm text-[#736F6A]`}>
                Todavía no hay pedidos registrados.
              </div>
            ) : (
              orders.map((order) => (
                <div key={order.id} className={`${SURFACE_CARD} p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E3DD] pb-3">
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
                        className={`rounded-lg ${SURFACE_INPUT} py-1 text-xs capitalize`}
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
                    <p className="mt-2 rounded-lg bg-[#F7F6F3] px-3 py-2 text-xs text-[#736F6A]">
                      Notas: {order.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'config' && (
          <form onSubmit={saveSettings} className={`max-w-lg space-y-4 p-5 sm:p-6 ${SURFACE_CARD}`}>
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
              className="flex items-center gap-2 rounded-lg bg-[#1A1918] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#32302D]"
            >
              <Save className="h-4 w-4" />
              Guardar cambios
            </button>
          </form>
        )}
      </main>

      {/* Modal agregar/editar producto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/35 p-4">
          <form
            onSubmit={saveProduct}
            className={`max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto p-5 sm:p-6 ${SURFACE_CARD}`}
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
                className="rounded-lg p-1 text-[#736F6A] transition-colors hover:bg-[#F7F6F3] hover:text-[#1A1918]"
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
                <div className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-xl border border-[#E7E3DD] bg-white">
                  {PRESET_CATEGORIES.map((preset) => {
                    const active = categoryMode === 'preset' && pCategory === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => selectPresetCategory(preset)}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#F7F6F3] font-medium text-[#1A1918]'
                            : 'text-[#1A1918] hover:bg-[#F7F6F3]'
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
                    className={`flex w-full items-center gap-1.5 border-t border-[#E7E3DD] px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                      categoryMode === 'custom'
                        ? 'bg-[#F7F6F3] text-[#1A1918]'
                        : 'text-[#1A1918] hover:bg-[#F7F6F3]'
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
                          ? 'border-[#1A1918] bg-[#1A1918] text-white'
                          : 'border-[#D8D3CB] bg-white text-[#736F6A] hover:bg-[#F7F6F3] hover:text-[#1A1918]'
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
                    className="h-16 w-16 rounded-lg border border-[#E7E3DD] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#1A1918]/20 bg-white/60 text-[10px] text-[#736F6A]">
                    Sin foto
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#D8D3CB] px-3 py-2 text-xs font-medium text-[#1A1918] transition-colors hover:bg-[#F7F6F3]">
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
              className="w-full rounded-lg bg-[#1A1918] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#32302D] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar producto'}
            </button>
          </form>
        </div>
      )}
    
      {previewImage && (
        <div onClick={() => setPreviewImage(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-2xl border border-[#E7E3DD] bg-white p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-neutral-900">{previewImage.name}</p>
              <button type="button" onClick={() => setPreviewImage(null)} className="rounded-lg border border-[#D8D3CB] px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-100">Cerrar</button>
            </div>
            <img src={previewImage.src} alt={previewImage.name} className="max-h-[75vh] w-full rounded-xl bg-neutral-50 object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
