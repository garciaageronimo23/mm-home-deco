'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase, Product, Settings } from '@/lib/supabase';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  Instagram,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

type CartItem = {
  product: Product;
  quantity: number;
};

const SURFACE_CARD =
  'group relative overflow-hidden rounded-3xl border border-white/80 bg-white/78 backdrop-blur-xl shadow-[0_18px_44px_-18px_rgba(26,25,24,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-white hover:bg-white/95 hover:shadow-[0_28px_60px_-18px_rgba(26,25,24,0.32),inset_0_1px_0_rgba(255,255,255,1)]';

const SURFACE_INPUT =
  'rounded-xl border border-[#1A1918]/14 bg-white/80 px-3 py-2 text-sm text-[#1A1918] shadow-[inset_0_1px_2px_rgba(26,25,24,0.05)] backdrop-blur-sm transition-all duration-200 focus:border-[#1A1918]/45 focus:bg-white focus:shadow-[0_8px_24px_-12px_rgba(26,25,24,0.25)] focus:outline-none focus:ring-4 focus:ring-[#1A1918]/8';

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });

  // Spotlight reactivo al mouse sobre el fondo claro
  const [pointer, setPointer] = useState({ x: 50, y: 14, active: false });

  // Carrito y modales
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Checkout
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'Retiro' | 'Envío'>('Retiro');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Transferencia' | 'Efectivo'>('Transferencia');
  const [notes, setNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [lastOrderNumber, setLastOrderNumber] = useState<number | null>(null);

  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const loadStoreData = async () => {
    const [{ data: prods }, { data: set }] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);
    if (prods) {
      setProducts(prods.filter((p) => p.active !== false));
    }
    if (set) setSettings(set);
    setLoading(false);
  };

  useEffect(() => {
    loadStoreData();

    const channel = supabase
      .channel('storefront-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, loadStoreData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['Todos']);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const visibleProducts = useMemo(() => {
    if (selectedCategory === 'Todos') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Agregado: ${product.name}`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = Math.min(item.product.stock, item.quantity + delta);
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0),
    [cart]
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPointer({ x, y, active: true });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmittingOrder(true);

    try {
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          delivery_method: deliveryMethod,
          delivery_address: deliveryMethod === 'Envío' ? deliveryAddress.trim() : '',
          payment_method: paymentMethod,
          total: cartTotal,
          status: 'pendiente',
          notes: notes.trim(),
        })
        .select('id, order_number')
        .single();

      if (orderErr || !order) {
        alert(`No se pudo registrar el pedido: ${orderErr?.message || 'Error desconocido'}`);
        return;
      }

      const itemsPayload = cart.map((item) => ({
        order_id: order.id,
        product_name: item.product.name,
        quantity: item.quantity,
        unit_price: item.product.price,
      }));

      const { error: itemsErr } = await supabase.from('order_items').insert(itemsPayload);
      if (itemsErr) {
        alert(`Pedido creado, pero hubo un error en el detalle: ${itemsErr.message}`);
      }

      const lines = cart.map(
        (item) =>
          `• ${item.quantity}x ${item.product.name} (${item.product.unit_label}) - ${formatPrice(
            item.product.price * item.quantity
          )}`
      );

      const message = [
        `Hola! Quiero confirmar el Pedido #${order.order_number} en María Medina Home & Deco:`,
        ...lines,
        `Total: ${formatPrice(cartTotal)}`,
        `Cliente: ${customerName.trim()} (${customerPhone.trim()})`,
        `Entrega: ${deliveryMethod}${deliveryMethod === 'Envío' ? ` - ${deliveryAddress.trim()}` : ''}`,
        `Pago: ${paymentMethod}`,
        notes.trim() ? `Notas: ${notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(message)}`;
      setLastOrderNumber(order.order_number);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setNotes('');
      await loadStoreData();
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const cleanInstagram = (settings.instagram || '@mariamedina_homedeco').replace(/^@/, '');

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointer((prev) => ({ ...prev, active: false }))}
      className="relative min-h-screen overflow-x-clip bg-[#F3F1ED] text-[#1A1918]"
    >
      {/* Fondo blanco translúcido animado que sigue al cursor */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-300 ease-out"
        style={{
          background: pointer.active
            ? `radial-gradient(780px circle at ${pointer.x}% ${pointer.y}%, rgba(255,255,255,0.96), rgba(255,255,255,0.52) 38%, rgba(255,255,255,0.12) 72%)`
            : 'radial-gradient(960px circle at 50% 0%, rgba(255,255,255,0.92), rgba(255,255,255,0.22) 65%, transparent)',
        }}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-white/80 bg-[#1A1918]/92 px-4 py-2.5 text-xs font-medium text-white shadow-[0_18px_40px_-10px_rgba(26,25,24,0.55)] backdrop-blur-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/75 bg-white/72 backdrop-blur-xl shadow-[0_10px_30px_-16px_rgba(26,25,24,0.22)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <a href="#catalogo" className="min-w-0">
            <p className="truncate font-serif text-lg tracking-tight text-[#1A1918] sm:text-xl">
              María Medina
            </p>
            <p className="truncate text-[10px] uppercase tracking-[0.26em] text-[#736F6A]">
              Home &amp; Deco
            </p>
          </a>

          <nav className="flex items-center gap-2 sm:gap-3">
            <a
              href={`https://instagram.com/${cleanInstagram}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="rounded-full border border-[#1A1918]/12 bg-white/85 p-2 text-[#1A1918] shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#1A1918]/35 hover:bg-white"
            >
              <Instagram className="h-4 w-4" />
            </a>
            <Link
              href="/admin"
              className="hidden items-center gap-1.5 rounded-full border border-[#1A1918]/12 bg-white/85 px-3.5 py-2 text-xs text-[#736F6A] shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#1A1918]/35 hover:text-[#1A1918] sm:flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2 rounded-full bg-[#1A1918] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white shadow-[0_12px_28px_-10px_rgba(26,25,24,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D] active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:py-14">
        {/* Hero */}
        <section className={`${SURFACE_CARD} mb-10 px-6 py-10 text-center sm:px-12 sm:py-14`}>
          <div className="mx-auto max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#1A1918]/10 bg-white/80 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] text-[#736F6A] shadow-2xs">
              <Sparkles className="h-3 w-3" />
              Edición de mesa
            </div>
            <h1 className="font-serif text-3xl tracking-tight text-[#1A1918] sm:text-5xl">
              Detalles que visten la mesa con calma.
            </h1>
            <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#736F6A] sm:text-base">
              Platos de sitio, portacubiertos y servilletas con estampas cuidadas, pensados para
              reuniones, celebraciones y el día a día.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#catalogo"
                className="rounded-full bg-[#1A1918] px-6 py-3 text-xs font-medium uppercase tracking-widest text-white shadow-[0_14px_30px_-10px_rgba(26,25,24,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D]"
              >
                Explorar catálogo
              </a>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="rounded-full border border-[#1A1918]/15 bg-white/85 px-6 py-3 text-xs font-medium uppercase tracking-widest text-[#1A1918] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white"
              >
                Ver pedido ({cartCount})
              </button>
            </div>
          </div>
        </section>

        {/* Catálogo */}
        <section id="catalogo">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-[#1A1918] sm:text-3xl">Catálogo</h2>
              <p className="text-xs text-[#736F6A]">Stock sincronizado en tiempo real</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs transition duration-200 hover:-translate-y-0.5 ${
                    selectedCategory === cat
                      ? 'border-[#1A1918] bg-[#1A1918] text-white shadow-[0_10px_22px_-10px_rgba(26,25,24,0.5)]'
                      : 'border-white/80 bg-white/75 text-[#736F6A] shadow-xs backdrop-blur-md hover:bg-white hover:text-[#1A1918]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-88 animate-pulse rounded-3xl border border-white/70 bg-white/70 shadow-md"
                />
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className={`${SURFACE_CARD} py-14 text-center text-sm text-[#736F6A]`}>
              No hay productos disponibles en esta categoría por el momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product) => {
                const outOfStock = product.stock <= 0;
                const lowStock = product.stock > 0 && product.stock <= 5;
                return (
                  <article key={product.id} className={`${SURFACE_CARD} flex flex-col`}>
                    <button
                      type="button"
                      onClick={() => setDetailProduct(product)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-[#1A1918]/5 text-left"
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#736F6A]">
                          Sin foto
                        </div>
                      )}
                      <div className="absolute right-3 top-3">
                        {outOfStock ? (
                          <span className="rounded-full border border-red-200/80 bg-white/90 px-2.5 py-1 text-[10px] font-medium text-red-700 shadow-sm backdrop-blur-md">
                            Sin stock
                          </span>
                        ) : lowStock ? (
                          <span className="rounded-full border border-amber-200/80 bg-white/90 px-2.5 py-1 text-[10px] font-medium text-amber-800 shadow-sm backdrop-blur-md">
                            Últimos {product.stock}
                          </span>
                        ) : null}
                      </div>
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.2em] text-[#736F6A]">
                          {product.category} · {product.unit_label}
                        </p>
                        <button
                          type="button"
                          onClick={() => setDetailProduct(product)}
                          className="mt-1 text-left font-serif text-xl text-[#1A1918] transition hover:opacity-75"
                        >
                          {product.name}
                        </button>
                        {product.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#736F6A]">
                            {product.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[#1A1918]/8 pt-4">
                        <span className="text-lg font-semibold tabular-nums text-[#1A1918]">
                          {formatPrice(product.price)}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(product)}
                          className="rounded-full bg-[#1A1918] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white shadow-[0_10px_22px_-10px_rgba(26,25,24,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#32302D] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {outOfStock ? 'Agotado' : 'Agregar'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-14 border-t border-white/75 bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#736F6A] sm:flex-row">
          <div>
            <p className="font-serif text-base text-[#1A1918]">María Medina Home &amp; Deco</p>
            <p className="mt-0.5">@{cleanInstagram}</p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`https://wa.me/${settings.whatsapp_number}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-full border border-[#1A1918]/12 bg-white/85 px-4 py-2 text-[#1A1918] shadow-xs transition hover:-translate-y-0.5 hover:bg-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <Link
              href="/admin"
              className="rounded-full border border-[#1A1918]/12 bg-white/85 px-4 py-2 text-[#1A1918] shadow-xs transition hover:-translate-y-0.5 hover:bg-white"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Modal detalle de producto */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/35 p-4 backdrop-blur-md">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/85 bg-white/94 shadow-[0_32px_76px_-18px_rgba(26,25,24,0.45)] backdrop-blur-2xl">
            <div className="relative aspect-[4/3] w-full bg-[#1A1918]/5">
              {detailProduct.image_url ? (
                <img
                  src={detailProduct.image_url}
                  alt={detailProduct.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-[#736F6A]">
                  Sin foto
                </div>
              )}
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="absolute right-3 top-3 rounded-full border border-white/80 bg-white/85 p-2 text-[#1A1918] shadow-md backdrop-blur-md transition hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#736F6A]">
                {detailProduct.category} · {detailProduct.unit_label}
              </p>
              <h3 className="mt-1 font-serif text-2xl text-[#1A1918]">{detailProduct.name}</h3>
              {detailProduct.description && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#736F6A]">
                  {detailProduct.description}
                </p>
              )}
              <div className="mt-6 flex items-center justify-between border-t border-[#1A1918]/8 pt-4">
                <div>
                  <span className="text-xl font-semibold tabular-nums text-[#1A1918]">
                    {formatPrice(detailProduct.price)}
                  </span>
                  <p className="text-[11px] text-[#736F6A]">
                    {detailProduct.stock > 0
                      ? `${detailProduct.stock} packs disponibles`
                      : 'Sin stock'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={detailProduct.stock <= 0}
                  onClick={() => {
                    addToCart(detailProduct);
                    setDetailProduct(null);
                  }}
                  className="rounded-full bg-[#1A1918] px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-white shadow-[0_12px_26px_-10px_rgba(26,25,24,0.55)] transition hover:-translate-y-0.5 hover:bg-[#32302D] disabled:opacity-40"
                >
                  Agregar al pedido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer / Modal de carrito y checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1A1918]/35 backdrop-blur-md">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/85 bg-white/94 shadow-[0_32px_76px_-18px_rgba(26,25,24,0.45)] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-[#1A1918]/8 px-6 py-4">
              <div>
                <h2 className="font-serif text-xl text-[#1A1918]">Tu pedido</h2>
                <p className="text-[11px] text-[#736F6A]">{cartCount} items seleccionados</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1.5 text-[#736F6A] transition hover:bg-[#1A1918]/5 hover:text-[#1A1918]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {lastOrderNumber && cart.length === 0 && (
                <div className="rounded-2xl border border-[#1A1918]/10 bg-[#F3F1ED]/85 p-4 text-xs text-[#1A1918]">
                  Pedido <span className="font-semibold">#{lastOrderNumber}</span> registrado. Si no
                  se abrió WhatsApp, podés coordinar desde el botón del pie.
                </div>
              )}

              {cart.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#736F6A]">
                  Todavía no agregaste productos.
                </p>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#1A1918]/8 bg-white/80 p-3 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#1A1918]">
                            {product.name}
                          </p>
                          <p className="text-[11px] tabular-nums text-[#736F6A]">
                            {product.unit_label} · {formatPrice(product.price)} c/u
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, -1)}
                            className="rounded-full border border-[#1A1918]/12 bg-white p-1"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 1)}
                            className="rounded-full border border-[#1A1918]/12 bg-white p-1"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            className="ml-1 rounded-full p-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleCheckout} className="space-y-3 border-t border-[#1A1918]/8 pt-4">
                    <div>
                      <label className="mb-1 block text-xs text-[#736F6A]">Nombre y apellido *</label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className={`w-full ${SURFACE_INPUT}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#736F6A]">Teléfono / WhatsApp *</label>
                      <input
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className={`w-full ${SURFACE_INPUT}`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs text-[#736F6A]">Entrega</label>
                        <select
                          value={deliveryMethod}
                          onChange={(e) =>
                            setDeliveryMethod(e.target.value as 'Retiro' | 'Envío')
                          }
                          className={`w-full ${SURFACE_INPUT}`}
                        >
                          <option value="Retiro">Retiro</option>
                          <option value="Envío">Envío</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#736F6A]">Pago</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) =>
                            setPaymentMethod(e.target.value as 'Transferencia' | 'Efectivo')
                          }
                          className={`w-full ${SURFACE_INPUT}`}
                        >
                          <option value="Transferencia">Transferencia</option>
                          <option value="Efectivo">Efectivo</option>
                        </select>
                      </div>
                    </div>
                    {deliveryMethod === 'Envío' && (
                      <div>
                        <label className="mb-1 block text-xs text-[#736F6A]">Dirección *</label>
                        <input
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className={`w-full ${SURFACE_INPUT}`}
                        />
                      </div>
                    )}
                    {paymentMethod === 'Transferencia' && settings.bank_alias && (
                      <div className="rounded-xl border border-[#1A1918]/10 bg-[#F3F1ED]/85 px-3 py-2 text-xs text-[#1A1918]">
                        Alias: <span className="font-semibold">{settings.bank_alias}</span>
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs text-[#736F6A]">Notas</label>
                      <input
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Opcional"
                        className={`w-full ${SURFACE_INPUT}`}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 text-sm font-semibold">
                      <span>Total</span>
                      <span className="text-lg tabular-nums">{formatPrice(cartTotal)}</span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full rounded-full bg-[#1A1918] py-3 text-xs font-medium uppercase tracking-widest text-white shadow-[0_14px_30px_-10px_rgba(26,25,24,0.6)] transition hover:-translate-y-0.5 hover:bg-[#32302D] disabled:opacity-60"
                    >
                      {submittingOrder ? 'Enviando...' : 'Confirmar por WhatsApp'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
