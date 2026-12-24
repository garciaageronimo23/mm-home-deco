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
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
  Truck,
  Sparkles,
} from 'lucide-react';

type CartItem = {
  product: Product;
  quantity: number;
};

type ViewMode = 'inicio' | 'catalogo';

const NAV_CATEGORIES = [
  { label: 'Platos de sitio', value: 'Platos de sitio' },
  { label: 'Portacubiertos', value: 'Portacubiertos' },
  { label: 'Servilletas', value: 'Servilletas' },
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>('inicio');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [logoBroken, setLogoBroken] = useState(false);

  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });

  // Halo crema/blanco reactivo al mouse
  const [pointer, setPointer] = useState({ x: 50, y: 12, active: false });

  // Carrito y modales
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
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
    const set = new Set<string>(['Todos', 'Platos de sitio', 'Portacubiertos', 'Servilletas']);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const visibleProducts = useMemo(() => {
    if (selectedCategory === 'Todos') return products;
    const target = selectedCategory.toLowerCase();
    return products.filter((p) => (p.category || '').toLowerCase() === target);
  }, [products, selectedCategory]);

  const openCatalog = (category = 'Todos') => {
    setSelectedCategory(category);
    setView('catalogo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openHome = () => {
    setView('inicio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProductModal = (product: Product) => {
    setDetailProduct(product);
    setDetailQty(1);
  };

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const addToCart = (product: Product, qtyToAdd = 1) => {
    if (product.stock <= 0) return;
    const safeQty = Math.max(1, qtyToAdd);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + safeQty);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
        );
      }
      const initialQty = Math.min(product.stock, safeQty);
      return [...prev, { product, quantity: initialQty }];
    });
    showToast(`Agregado: ${product.name} (${safeQty})`);
  };

  const sendProductWhatsapp = (product: Product, qty: number) => {
    const safeQty = Math.max(1, qty);
    const subtotal = product.price * safeQty;
    const message = [
      'Hola! Quiero consultar / pedir este producto en María Medina Home & Deco:',
      `• ${safeQty}x ${product.name} (${product.category} · ${product.unit_label}) - ${formatPrice(subtotal)}`,
    ].join('\n');
    const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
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

  const BrandLogo = ({ size = 'sm' }: { size?: 'sm' | 'lg' }) => {
    if (!logoBroken) {
      return (
        <img
          src="/logo.png"
          alt="María Medina Home & Deco"
          onError={() => setLogoBroken(true)}
          className={
            size === 'lg'
              ? 'mx-auto h-20 w-20 rounded-full border border-[#D8CBB8] bg-[#FAF7F2] object-contain p-1.5 shadow-[0_14px_30px_-12px_rgba(43,38,35,0.28)]'
              : 'h-10 w-10 shrink-0 rounded-full border border-[#D8CBB8] bg-[#FAF7F2] object-contain p-1 shadow-xs'
          }
        />
      );
    }

    return (
      <div
        className={
          size === 'lg'
            ? 'mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#D8CBB8] bg-[#FAF7F2] font-serif text-2xl text-[#2B2623] shadow-[0_14px_30px_-12px_rgba(43,38,35,0.28)]'
            : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D8CBB8] bg-[#FAF7F2] font-serif text-sm text-[#2B2623] shadow-xs'
        }
      >
        MM
      </div>
    );
  };

  return (
    <div
      id="inicio"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointer((prev) => ({ ...prev, active: false }))}
      className="relative min-h-screen overflow-x-clip bg-[#F5EFE6] text-[#2B2623]"
    >
      {/* Halo crema/blanco animado con el mouse */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-300 ease-out"
        style={{
          background: pointer.active
            ? `radial-gradient(820px circle at ${pointer.x}% ${pointer.y}%, rgba(255,253,249,0.96), rgba(245,239,230,0.58) 42%, rgba(235,224,207,0.18) 76%)`
            : 'radial-gradient(980px circle at 50% 0%, rgba(255,253,249,0.9), rgba(245,239,230,0.35) 65%, transparent)',
        }}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-[#E6DCCB] bg-[#2B2623]/95 px-4 py-2.5 text-xs font-medium text-[#FAF7F2] shadow-[0_18px_40px_-10px_rgba(43,38,35,0.45)] backdrop-blur-md">
          <CheckCircle2 className="h-4 w-4 text-[#D8CBB8]" />
          {toast}
        </div>
      )}

      {/* Barra superior fija siempre visible */}
      <header className="sticky top-0 z-40 border-b border-[#DFD5C5]/90 bg-[#FAF7F2]/85 backdrop-blur-xl shadow-[0_10px_30px_-16px_rgba(43,38,35,0.22)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={openHome}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <p className="truncate font-serif text-base leading-tight text-[#2B2623] sm:text-lg">
                María Medina
              </p>
              <p className="truncate text-[9px] uppercase tracking-[0.24em] text-[#7A6F64]">
                Home &amp; Deco
              </p>
            </div>
          </button>

          {/* Barra de navegación entre vistas (siempre presente) */}
          <nav className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={openHome}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                view === 'inicio'
                  ? 'bg-[#2B2623] text-[#FAF7F2] shadow-xs'
                  : 'text-[#6F655B] hover:bg-[#EFE7DA] hover:text-[#2B2623]'
              }`}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => openCatalog('Todos')}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                view === 'catalogo' && selectedCategory === 'Todos'
                  ? 'bg-[#2B2623] text-[#FAF7F2] shadow-xs'
                  : 'text-[#6F655B] hover:bg-[#EFE7DA] hover:text-[#2B2623]'
              }`}
            >
              Catálogo
            </button>
            {NAV_CATEGORIES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => openCatalog(item.value)}
                className={`rounded-full px-3 py-1.5 text-xs transition ${
                  view === 'catalogo' && selectedCategory === item.value
                    ? 'bg-[#2B2623] text-[#FAF7F2] shadow-xs'
                    : 'text-[#6F655B] hover:bg-[#EFE7DA] hover:text-[#2B2623]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <a
              href="#nosotros"
              onClick={() => setView('inicio')}
              className="rounded-full px-3 py-1.5 text-xs text-[#6F655B] transition hover:bg-[#EFE7DA] hover:text-[#2B2623]"
            >
              Info
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={`https://instagram.com/${cleanInstagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#D8CBB8] bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-medium text-[#2B2623] shadow-2xs transition hover:-translate-y-0.5 hover:bg-[#EFE7DA]"
            >
              IG
            </a>
            <Link
              href="/admin"
              className="hidden items-center gap-1.5 rounded-full border border-[#D8CBB8] bg-[#FAF7F2] px-3 py-1.5 text-xs text-[#6F655B] shadow-2xs transition hover:-translate-y-0.5 hover:text-[#2B2623] sm:flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2 rounded-full bg-[#2B2623] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#FAF7F2] shadow-[0_12px_26px_-10px_rgba(43,38,35,0.45)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#413A35] active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Barra de vistas compacta en celular (siempre visible) */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#E6DCCB]/80 bg-[#FAF7F2]/90 px-4 py-2 md:hidden">
          <button
            type="button"
            onClick={openHome}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] transition ${
              view === 'inicio'
                ? 'bg-[#2B2623] text-[#FAF7F2]'
                : 'bg-[#EFE7DA] text-[#6F655B]'
            }`}
          >
            Inicio
          </button>
          <button
            type="button"
            onClick={() => openCatalog('Todos')}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] transition ${
              view === 'catalogo' && selectedCategory === 'Todos'
                ? 'bg-[#2B2623] text-[#FAF7F2]'
                : 'bg-[#EFE7DA] text-[#6F655B]'
            }`}
          >
            Catálogo
          </button>
          {NAV_CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => openCatalog(item.value)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] transition ${
                view === 'catalogo' && selectedCategory === item.value
                  ? 'bg-[#2B2623] text-[#FAF7F2]'
                  : 'bg-[#EFE7DA] text-[#6F655B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:py-12">
        {view === 'inicio' ? (
          <>
            {/* Hero con logo y frase enfocada en lo que venden */}
            <section className="group relative mb-8 overflow-hidden rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/85 px-6 py-10 text-center shadow-[0_22px_50px_-20px_rgba(43,38,35,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_65px_-22px_rgba(43,38,35,0.3)] sm:px-12 sm:py-12">
              <BrandLogo size="lg" />
              <p className="mt-4 text-[10px] uppercase tracking-[0.28em] text-[#7A6F64]">
                María Medina · Home &amp; Deco
              </p>
              <h1 className="mx-auto mt-2 max-w-2xl font-serif text-3xl tracking-tight text-[#2B2623] sm:text-5xl">
                Platos de sitio, portacubiertos y servilletas para tu mesa.
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6F655B]">
                Líneas de mesa coordinadas para reuniones, eventos y celebraciones. Elegí el pack
                que necesitás y confirmá tu pedido por WhatsApp.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openCatalog('Todos')}
                  className="rounded-full bg-[#2B2623] px-6 py-3 text-xs font-medium uppercase tracking-widest text-[#FAF7F2] shadow-[0_14px_30px_-10px_rgba(43,38,35,0.45)] transition hover:-translate-y-0.5 hover:bg-[#413A35]"
                >
                  Ir al catálogo
                </button>
                <a
                  href={`https://wa.me/${settings.whatsapp_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-[#D8CBB8] bg-white/80 px-6 py-3 text-xs font-medium uppercase tracking-widest text-[#2B2623] shadow-xs transition hover:-translate-y-0.5 hover:bg-white"
                >
                  Consultar por WhatsApp
                </a>
              </div>
            </section>

            {/* Accesos directos a líneas */}
            <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {NAV_CATEGORIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => openCatalog(item.value)}
                  className="group rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/85 p-6 text-left shadow-[0_14px_32px_-16px_rgba(43,38,35,0.2)] backdrop-blur-md transition duration-300 hover:-translate-y-1.5 hover:bg-white hover:shadow-[0_24px_48px_-18px_rgba(43,38,35,0.28)]"
                >
                  <div className="flex items-center justify-between">
                    <Sparkles className="h-4 w-4 text-[#7A6F64]" />
                    <span className="text-[11px] font-medium text-[#7A6F64] transition group-hover:translate-x-0.5 group-hover:text-[#2B2623]">
                      Ver línea →
                    </span>
                  </div>
                  <h2 className="mt-4 font-serif text-xl text-[#2B2623]">{item.label}</h2>
                  <p className="mt-1 text-xs text-[#6F655B]">
                    Explorá los diseños disponibles de {item.label.toLowerCase()}.
                  </p>
                </button>
              ))}
            </section>

            {/* Bloque informativo / Cómo pedir */}
            <section
              id="nosotros"
              className="scroll-mt-28 rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/85 p-6 shadow-[0_18px_44px_-20px_rgba(43,38,35,0.2)] backdrop-blur-xl sm:p-10"
            >
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="md:col-span-2">
                  <p className="text-[10px] uppercase tracking-[0.26em] text-[#7A6F64]">
                    Información
                  </p>
                  <h3 className="mt-1.5 font-serif text-2xl text-[#2B2623]">
                    Cómo comprar en María Medina Home &amp; Deco
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#6F655B]">
                    Entrá a <strong>Catálogo</strong> o elegí una categoría desde la barra superior.
                    Tocá cualquier diseño para ver su foto completa y su descripción, sumá los packs
                    al carrito y enviá el pedido por WhatsApp para coordinar retiro o envío.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#6F655B]">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD5C5] bg-[#EFE7DA]/70 px-3 py-1">
                      <Truck className="h-3.5 w-3.5 text-[#2B2623]" />
                      Retiro o envío coordinado
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD5C5] bg-[#EFE7DA]/70 px-3 py-1">
                      <MessageCircle className="h-3.5 w-3.5 text-[#2B2623]" />
                      Transferencia o efectivo
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#DFD5C5] bg-[#EFE7DA]/70 p-5 text-xs text-[#2B2623]">
                  <p className="font-semibold uppercase tracking-wider text-[#6F655B]">Contacto</p>
                  <p className="mt-2 font-medium">Instagram: @{cleanInstagram}</p>
                  {settings.bank_alias && (
                    <p className="mt-1 text-[#6F655B]">Alias: {settings.bank_alias}</p>
                  )}
                  <a
                    href={`https://wa.me/${settings.whatsapp_number}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#2B2623] px-4 py-2 text-[11px] font-medium text-[#FAF7F2] transition hover:bg-[#413A35]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Escribir por WhatsApp
                  </a>
                </div>
              </div>
            </section>
          </>
        ) : (
          /* Vista dedicada de Catálogo */
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/85 px-5 py-4 shadow-sm backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={openHome}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CBB8] bg-white/85 px-3.5 py-1.5 text-xs text-[#2B2623] transition hover:bg-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Inicio
                </button>
                <div>
                  <h1 className="font-serif text-2xl text-[#2B2623]">
                    {selectedCategory === 'Todos' ? 'Catálogo' : selectedCategory}
                  </h1>
                  <p className="text-[11px] text-[#7A6F64]">
                    {visibleProducts.length} {visibleProducts.length === 1 ? 'diseño' : 'diseños'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs transition duration-200 hover:-translate-y-0.5 ${
                      selectedCategory === cat
                        ? 'border-[#2B2623] bg-[#2B2623] text-[#FAF7F2] shadow-sm'
                        : 'border-[#DFD5C5] bg-[#FAF7F2]/85 text-[#6F655B] hover:bg-white hover:text-[#2B2623]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-80 animate-pulse rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/80"
                  />
                ))}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/85 py-14 text-center text-sm text-[#6F655B]">
                No hay productos disponibles en esta categoría por el momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProducts.map((product) => {
                  const outOfStock = product.stock <= 0;
                  return (
                    <article
                      key={product.id}
                      className="group relative flex flex-col overflow-hidden rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/90 shadow-[0_18px_42px_-18px_rgba(43,38,35,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[#CBBBA3] hover:bg-white hover:shadow-[0_28px_58px_-18px_rgba(43,38,35,0.32)]"
                    >
                      {/* Pestaña / etiqueta flotante del pack */}
                      <div className="flex items-center justify-between gap-2 border-b border-[#EAE1D3] bg-[#EFE7DA]/75 px-4 py-2.5">
                        <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#6F655B]">
                          {product.category}
                        </span>
                        <span className="rounded-full border border-[#D4C5AE] bg-[#FAF7F2] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#2B2623] shadow-2xs">
                          {product.unit_label}
                        </span>
                      </div>

                      {/* Imagen completa sin recorte */}
                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#F5EFE6]/70 p-4 text-left"
                      >
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-contain transition duration-500 ease-out group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-[#7A6F64]">
                            Sin foto
                          </div>
                        )}

                        {outOfStock && (
                          <span className="absolute bottom-3 right-3 rounded-full border border-red-200 bg-red-50/95 px-2.5 py-0.5 text-[10px] font-medium text-red-700 shadow-xs backdrop-blur-md">
                            Agotado
                          </span>
                        )}
                      </button>

                      {/* Pie de tarjeta limpio (sin descripción) */}
                      <div className="flex flex-1 flex-col justify-between border-t border-[#EAE1D3] bg-[#FAF7F2]/70 p-5">
                        <button
                          type="button"
                          onClick={() => openProductModal(product)}
                          className="text-left font-serif text-xl leading-snug text-[#2B2623] transition hover:opacity-75"
                        >
                          {product.name}
                        </button>

                        <div className="mt-4 flex items-center justify-between gap-2">
                          <span className="text-lg font-semibold tabular-nums text-[#2B2623]">
                            {formatPrice(product.price)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openProductModal(product)}
                              className="rounded-full border border-[#D8CBB8] bg-white/85 px-3 py-1.5 text-[11px] font-medium text-[#2B2623] transition hover:bg-white"
                            >
                              Ver
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => addToCart(product, 1)}
                              className="rounded-full bg-[#2B2623] px-4 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#FAF7F2] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#413A35] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {outOfStock ? 'Agotado' : 'Agregar'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-10 border-t border-[#DFD5C5] bg-[#FAF7F2]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-[#6F655B] sm:flex-row">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <div>
              <p className="font-serif text-base text-[#2B2623]">María Medina Home &amp; Deco</p>
              <p>@{cleanInstagram}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={openHome}
              className="rounded-full border border-[#D8CBB8] bg-white/80 px-4 py-2 text-[#2B2623] transition hover:bg-white"
            >
              Inicio
            </button>
            <Link
              href="/admin"
              className="rounded-full border border-[#D8CBB8] bg-white/80 px-4 py-2 text-[#2B2623] transition hover:bg-white"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Modal doble: izquierda foto completa, derecha descripción + acciones */}
      {detailProduct && (
        <div
          onClick={() => setDetailProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2623]/45 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="grid max-h-[92vh] w-full max-w-4xl grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2"
          >
            {/* Ventana izquierda: foto completa */}
            <div className="relative flex min-h-[300px] flex-col overflow-hidden rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/96 shadow-[0_28px_66px_-18px_rgba(43,38,35,0.45)] backdrop-blur-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#EAE1D3] bg-[#EFE7DA]/75 px-5 py-3">
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#6F655B]">
                  {detailProduct.category}
                </span>
                <span className="rounded-full border border-[#D4C5AE] bg-[#FAF7F2] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#2B2623]">
                  {detailProduct.unit_label}
                </span>
              </div>
              <div className="flex flex-1 items-center justify-center bg-[#F5EFE6]/70 p-6">
                {detailProduct.image_url ? (
                  <img
                    src={detailProduct.image_url}
                    alt={detailProduct.name}
                    className="max-h-[420px] w-full object-contain"
                  />
                ) : (
                  <div className="flex h-64 w-full items-center justify-center text-xs text-[#7A6F64]">
                    Sin foto
                  </div>
                )}
              </div>
            </div>

            {/* Ventana derecha: descripción + unidades + agregar + WhatsApp */}
            <div className="flex flex-col justify-between rounded-3xl border border-[#DFD5C5] bg-[#FAF7F2]/96 p-6 shadow-[0_28px_66px_-18px_rgba(43,38,35,0.45)] backdrop-blur-2xl">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.22em] text-[#7A6F64]">
                      Detalle del producto
                    </p>
                    <h3 className="mt-1 font-serif text-2xl text-[#2B2623] sm:text-3xl">
                      {detailProduct.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailProduct(null)}
                    aria-label="Cerrar"
                    className="rounded-full border border-[#D8CBB8] bg-white/90 p-2 text-[#2B2623] shadow-xs transition hover:bg-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline gap-2.5">
                  <span className="text-2xl font-semibold tabular-nums text-[#2B2623]">
                    {formatPrice(detailProduct.price)}
                  </span>
                  <span className="text-xs text-[#7A6F64]">· {detailProduct.unit_label}</span>
                </div>

                {detailProduct.description && (
                  <div className="mt-5 rounded-2xl border border-[#EAE1D3] bg-[#F5EFE6]/75 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7A6F64]">
                      Descripción
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2B2623]">
                      {detailProduct.description}
                    </p>
                  </div>
                )}

                <div className="mt-5">
                  <label className="mb-2 block text-xs font-medium text-[#6F655B]">
                    Cantidad de packs
                  </label>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#D8CBB8] bg-white/90 px-2 py-1.5 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="rounded-full p-1.5 text-[#2B2623] transition hover:bg-[#EFE7DA]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold tabular-nums">
                      {detailQty}
                    </span>
                    <button
                      type="button"
                      disabled={detailProduct.stock <= 0 || detailQty >= detailProduct.stock}
                      onClick={() =>
                        setDetailQty((q) => Math.min(detailProduct.stock, q + 1))
                      }
                      className="rounded-full p-1.5 text-[#2B2623] transition hover:bg-[#EFE7DA] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-[#EAE1D3] pt-5">
                <button
                  type="button"
                  disabled={detailProduct.stock <= 0}
                  onClick={() => {
                    addToCart(detailProduct, detailQty);
                    setDetailProduct(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2B2623] py-3 text-xs font-medium uppercase tracking-widest text-[#FAF7F2] shadow-md transition hover:-translate-y-0.5 hover:bg-[#413A35] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {detailProduct.stock <= 0
                    ? 'Agotado'
                    : `Agregar al pedido · ${formatPrice(detailProduct.price * detailQty)}`}
                </button>

                <button
                  type="button"
                  onClick={() => sendProductWhatsapp(detailProduct, detailQty)}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[#D8CBB8] bg-white/90 py-3 text-xs font-medium uppercase tracking-widest text-[#2B2623] shadow-xs transition hover:-translate-y-0.5 hover:bg-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Enviar por WhatsApp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer / Modal de carrito y checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#2B2623]/40 backdrop-blur-md">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#DFD5C5] bg-[#FAF7F2]/96 shadow-[0_32px_76px_-18px_rgba(43,38,35,0.45)] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE1D3] px-6 py-4">
              <div>
                <h2 className="font-serif text-xl text-[#2B2623]">Tu pedido</h2>
                <p className="text-[11px] text-[#7A6F64]">{cartCount} items seleccionados</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1.5 text-[#6F655B] transition hover:bg-[#EFE7DA] hover:text-[#2B2623]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {lastOrderNumber && cart.length === 0 && (
                <div className="rounded-2xl border border-[#D8CBB8] bg-[#EFE7DA] p-4 text-xs text-[#2B2623]">
                  Pedido <span className="font-semibold">#{lastOrderNumber}</span> registrado. Si no
                  se abrió WhatsApp, podés coordinar desde el botón de contacto.
                </div>
              )}

              {cart.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#7A6F64]">
                  Todavía no agregaste productos.
                </p>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6DCCB] bg-white/85 p-3 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#2B2623]">
                            {product.name}
                          </p>
                          <p className="text-[11px] tabular-nums text-[#7A6F64]">
                            {product.unit_label} · {formatPrice(product.price)} c/u
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, -1)}
                            className="rounded-full border border-[#D8CBB8] bg-[#FAF7F2] p-1"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 1)}
                            className="rounded-full border border-[#D8CBB8] bg-[#FAF7F2] p-1"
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

                  <form onSubmit={handleCheckout} className="space-y-3 border-t border-[#EAE1D3] pt-4">
                    <div>
                      <label className="mb-1 block text-xs text-[#6F655B]">Nombre y apellido *</label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#6F655B]">Teléfono / WhatsApp *</label>
                      <input
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs text-[#6F655B]">Entrega</label>
                        <select
                          value={deliveryMethod}
                          onChange={(e) =>
                            setDeliveryMethod(e.target.value as 'Retiro' | 'Envío')
                          }
                          className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                        >
                          <option value="Retiro">Retiro</option>
                          <option value="Envío">Envío</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#6F655B]">Pago</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) =>
                            setPaymentMethod(e.target.value as 'Transferencia' | 'Efectivo')
                          }
                          className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                        >
                          <option value="Transferencia">Transferencia</option>
                          <option value="Efectivo">Efectivo</option>
                        </select>
                      </div>
                    </div>
                    {deliveryMethod === 'Envío' && (
                      <div>
                        <label className="mb-1 block text-xs text-[#6F655B]">Dirección *</label>
                        <input
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                        />
                      </div>
                    )}
                    {paymentMethod === 'Transferencia' && settings.bank_alias && (
                      <div className="rounded-xl border border-[#D8CBB8] bg-[#EFE7DA] px-3 py-2 text-xs text-[#2B2623]">
                        Alias: <span className="font-semibold">{settings.bank_alias}</span>
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs text-[#6F655B]">Notas</label>
                      <input
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Opcional"
                        className="w-full rounded-xl border border-[#D8CBB8] bg-white/85 px-3 py-2 text-sm text-[#2B2623] focus:border-[#2B2623] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 text-sm font-semibold">
                      <span>Total</span>
                      <span className="text-lg tabular-nums">{formatPrice(cartTotal)}</span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full rounded-full bg-[#2B2623] py-3 text-xs font-medium uppercase tracking-widest text-[#FAF7F2] shadow-md transition hover:-translate-y-0.5 hover:bg-[#413A35] disabled:opacity-60"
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
