'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase, Product, Settings } from '@/lib/supabase';
import {
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Truck,
  ShieldCheck,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  X,
  Camera,
  MapPin,
} from 'lucide-react';

interface CartItem {
  product: Product;
  quantity: number;
}

const CATEGORIES = [
  {
    id: 'PLATOS DE SITIO',
    title: 'Platos de sitio',
    subtitle: 'Redondos de 34 cm en papel obra 80 gr FSC',
  },
  {
    id: 'PORTACUBIERTOS',
    title: 'Portacubiertos',
    subtitle: 'El detalle ideal para vestir cada lugar en la mesa',
  },
  {
    id: 'SERVILLETAS',
    title: 'Servilletas',
    subtitle: 'Estampas delicadas para eventos y uso diario',
  },
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const [{ data: prods }, { data: sets }] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('settings').select('*').eq('id', 1).single(),
      ]);

      if (prods) setProducts(prods);
      if (sets) setSettings(sets);
    };

    loadData();
  }, []);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const featuredProducts = useMemo(() => {
    return products.filter((p) => p.stock > 0).slice(0, 3);
  }, [products]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const updateCartQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== id) return item;
          const nextQty = Math.min(item.product.stock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== id));
  };

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartTotal = cart.reduce((acc, i) => acc + i.product.price * i.quantity, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);

    const itemsPayload = cart.map((i) => ({
      product_id: i.product.id,
      name: i.product.name,
      unit_label: i.product.unit_label,
      price: i.product.price,
      quantity: i.quantity,
    }));

    await supabase.from('orders').insert([
      {
        customer_name: customerName.trim() || 'Cliente Web',
        notes: customerNotes.trim() || null,
        items: itemsPayload,
        total: cartTotal,
        status: 'pendiente',
      },
    ]);

    const lines = [
      `Hola! Quiero hacer un pedido en *María Medina Home & Deco*:`,
      customerName ? `• Nombre: ${customerName}` : '',
      '',
      ...cart.map(
        (i) =>
          `• ${i.quantity}x ${i.product.name} (${i.product.unit_label}) - ${formatPrice(
            i.product.price * i.quantity
          )}`
      ),
      '',
      `*Total estimado:* ${formatPrice(cartTotal)}`,
      customerNotes ? `\nNotas: ${customerNotes}` : '',
    ].filter(Boolean);

    const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
      lines.join('\n')
    )}`;
    window.open(waUrl, '_blank');

    setSubmitting(false);
    setCart([]);
    setCustomerName('');
    setCustomerNotes('');
    setCartOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F2EA] text-[#3A312A]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-dotted border-[#C9B9A3] bg-[#F7F2EA]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-dotted border-[#6B5B4B] bg-[#FCF9F4] font-serif text-lg font-bold tracking-tight text-[#3A312A]">
              M
            </div>
            <div className="leading-tight">
              <p className="font-serif text-base tracking-wide text-[#3A312A]">
                María Medina
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#7A6B5D]">
                Home &amp; Deco
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs uppercase tracking-wider text-[#6B5B4B] md:flex">
            <a href="#categorias" className="transition hover:text-[#3A312A]">
              Categorías
            </a>
            <a href="#destacados" className="transition hover:text-[#3A312A]">
              Destacados
            </a>
            <Link href="/catalogo" className="font-medium text-[#3A312A] transition hover:opacity-75">
              Catálogo
            </Link>
            <a href="#como-comprar" className="transition hover:text-[#3A312A]">
              Cómo comprar
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full border border-[#6B5B4B] bg-[#FCF9F4] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#3A312A] transition hover:bg-[#3A312A] hover:text-[#FCF9F4]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Pedido</span>
            {cartCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#5B6B56] px-1 text-[10px] font-semibold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Hero Editorial con Logo en grande */}
      <section className="relative overflow-hidden border-b border-dotted border-[#C9B9A3] bg-[#EFE7DB]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 md:grid-cols-12 md:py-24">
          <div className="md:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C9B9A3] bg-[#FCF9F4] px-3.5 py-1 text-[10px] uppercase tracking-[0.2em] text-[#6B5B4B]">
              <MapPin className="h-3 w-3" />
              Yerba Buena, Tucumán · Envíos &amp; Retiros
            </span>

            <h1 className="mt-5 font-serif text-4xl leading-tight tracking-tight text-[#3A312A] sm:text-5xl md:text-6xl">
              Elegancia y practicidad para cada ocasión.
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#6B5B4B] sm:text-base">
              Platos de sitio, portacubiertos y servilletas descartables con diseños
              exclusivos para vestir tu mesa con calidez y armonía.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/catalogo"
                className="inline-flex items-center gap-2 rounded-full bg-[#3A312A] px-7 py-3.5 text-xs font-medium uppercase tracking-wider text-[#FCF9F4] transition hover:bg-[#52453A]"
              >
                Ver catálogo completo
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <a
                href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
                  'Hola! Quiero consultar por productos de María Medina Home & Deco.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#6B5B4B] bg-[#FCF9F4] px-6 py-3.5 text-xs font-medium uppercase tracking-wider text-[#3A312A] transition hover:bg-[#E7DDD0]"
              >
                <MessageCircle className="h-4 w-4 text-[#5B6B56]" />
                Consultar por WhatsApp
              </a>
            </div>
          </div>

          {/* Logo Protagonista */}
          <div className="flex justify-center md:col-span-5">
            <div className="flex h-72 w-72 flex-col items-center justify-center rounded-full border border-dotted border-[#8C7A68] bg-[#FCF9F4] p-8 text-center shadow-sm sm:h-80 sm:w-80">
              <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-[#E2D6C5]">
                <span className="font-serif text-6xl font-normal tracking-widest text-[#3A312A] sm:text-7xl">
                  MM
                </span>
                <p className="mt-2 font-serif text-xl italic text-[#6B5B4B]">
                  María Medina
                </p>
                <span className="my-3 h-px w-14 bg-[#C9B9A3]" />
                <p className="text-[11px] uppercase tracking-[0.32em] text-[#7A6B5D]">
                  Home &amp; Deco
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section className="border-b border-dotted border-[#C9B9A3] bg-[#FCF9F4]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:grid-cols-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE7DB] text-[#5B4D40]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3A312A]">
                Estampas exclusivas
              </p>
              <p className="text-xs text-[#7A6B5D]">Diseños cuidados en cada colección.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE7DB] text-[#5B4D40]">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3A312A]">
                Retiros y envíos
              </p>
              <p className="text-xs text-[#7A6B5D]">Yerba Buena y San Miguel de Tucumán.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE7DB] text-[#5B4D40]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3A312A]">
                Atención directa
              </p>
              <p className="text-xs text-[#7A6B5D]">Coordinás tu pedido por WhatsApp.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categorías */}
      <section id="categorias" className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#7A6B5D]">
              Explorá por línea
            </p>
            <h2 className="mt-1 font-serif text-3xl text-[#3A312A]">Categorías</h2>
          </div>
          <Link
            href="/catalogo"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#6B5B4B] transition hover:text-[#3A312A]"
          >
            Ir al catálogo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/catalogo?categoria=${encodeURIComponent(cat.id)}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#DDD0BE] bg-[#FCF9F4] p-7 text-left transition hover:border-[#8C7A68] hover:shadow-sm"
            >
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#9A8A79]">
                  Línea
                </p>
                <h3 className="mt-1 font-serif text-2xl text-[#3A312A]">{cat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#6B5B4B]">
                  {cat.subtitle}
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#3A312A]">
                Explorar
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Publicaciones Destacadas */}
      {featuredProducts.length > 0 && (
        <section
          id="destacados"
          className="border-y border-dotted border-[#C9B9A3] bg-[#EFE7DB]/70 py-16"
        >
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#7A6B5D]">
                  Selección de la tienda
                </p>
                <h2 className="mt-1 font-serif text-3xl text-[#3A312A]">
                  Publicaciones destacadas
                </h2>
              </div>

              <Link
                href="/catalogo"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#3A312A] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[#FCF9F4] transition hover:bg-[#52453A]"
              >
                Ver todo el catálogo
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProducts.map((product) => (
                <article
                  key={`feat-${product.id}`}
                  className="group overflow-hidden rounded-2xl border border-[#DDD0BE] bg-[#FCF9F4] transition hover:shadow-md"
                >
                  <Link href={`/producto/${product.id}`} className="block">
                    <div className="relative aspect-square w-full overflow-hidden bg-[#EFE7DB]">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl text-[#C9B9A3]">
                          MM · H&amp;D
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-[#FCF9F4]/95 px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-[#3A312A] shadow-sm">
                        Destacado
                      </span>
                    </div>
                  </Link>

                  <div className="p-5">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A6B5D]">
                      {product.category}
                    </p>
                    <Link href={`/producto/${product.id}`}>
                      <h3 className="mt-1 font-serif text-xl text-[#3A312A] hover:underline">
                        {product.name}
                      </h3>
                    </Link>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-lg font-semibold text-[#3A312A]">
                        {formatPrice(product.price)}
                      </span>
                      <span className="rounded-full bg-[#EFE7DB] px-2.5 py-0.5 text-[11px] text-[#6B5B4B]">
                        {product.unit_label}
                      </span>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <Link
                        href={`/producto/${product.id}`}
                        className="flex-1 rounded-full border border-[#B8A690] py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-[#3A312A] transition hover:border-[#3A312A]"
                      >
                        Ver detalle
                      </Link>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="flex-1 rounded-full bg-[#3A312A] py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#FCF9F4] transition hover:bg-[#52453A]"
                      >
                        Agregar
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Cómo comprar */}
      <section
        id="como-comprar"
        className="border-t border-dotted border-[#C9B9A3] bg-[#FCF9F4] py-16"
      >
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-10 text-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#7A6B5D]">
              Simple y rápido
            </p>
            <h2 className="mt-1 font-serif text-3xl text-[#3A312A]">Cómo comprar</h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#8C7A68] bg-[#EFE7DB] font-serif text-base text-[#3A312A]">
                1
              </div>
              <h3 className="mt-4 font-serif text-xl text-[#3A312A]">Elegí tus productos</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#6B5B4B]">
                Ingresá al catálogo, recorré platos de sitio, portacubiertos y servilletas, y
                sumalos a tu pedido.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#8C7A68] bg-[#EFE7DB] font-serif text-base text-[#3A312A]">
                2
              </div>
              <h3 className="mt-4 font-serif text-xl text-[#3A312A]">Enviá por WhatsApp</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#6B5B4B]">
                El resumen se arma automático con cantidades y total estimado.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#8C7A68] bg-[#EFE7DB] font-serif text-base text-[#3A312A]">
                3
              </div>
              <h3 className="mt-4 font-serif text-xl text-[#3A312A]">Coordinamos la entrega</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#6B5B4B]">
                Retiro en Yerba Buena / San Miguel de Tucumán o envío a domicilio.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-dotted border-[#C9B9A3] bg-[#EFE7DB] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-dotted border-[#6B5B4B] bg-[#FCF9F4] font-serif text-base font-bold text-[#3A312A]">
              M
            </div>
            <div className="leading-tight">
              <p className="font-serif text-sm tracking-wide text-[#3A312A]">María Medina</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#7A6B5D]">
                Home &amp; Deco
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs text-[#6B5B4B]">
            <a
              href={`https://instagram.com/${(settings.instagram || '').replace('@', '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition hover:text-[#3A312A]"
            >
              <Camera className="h-4 w-4" />
              {settings.instagram}
            </a>
            <a
              href={`https://wa.me/${settings.whatsapp_number}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition hover:text-[#3A312A]"
            >
              <MessageCircle className="h-4 w-4 text-[#5B6B56]" />
              WhatsApp
            </a>
          </div>

          <p className="text-[11px] text-[#7A6B5D]">
            © 2026 María Medina Home &amp; Deco · Tucumán
          </p>
        </div>
      </footer>

      {/* Drawer del carrito */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#3A312A]/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-[#FCF9F4] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#DDD0BE] px-5 py-4">
              <h2 className="font-serif text-xl text-[#3A312A]">Tu pedido</h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1.5 text-[#7A6B5D] hover:bg-[#EFE7DB] hover:text-[#3A312A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#7A6B5D]">
                  Todavía no agregaste productos a tu pedido.
                </p>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex gap-3 rounded-xl border border-[#DDD0BE] bg-white p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#EFE7DB]">
                        {item.product.image_url && (
                          <img
                            src={item.product.image_url}
                            alt={item.product.name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-serif text-sm text-[#3A312A]">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-[#7A6B5D]">
                              {item.product.unit_label}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-[#9A8A79] hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-full border border-[#C9B9A3]">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, -1)}
                              className="p-1 text-[#6B5B4B] hover:text-[#3A312A]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-medium">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, 1)}
                              className="p-1 text-[#6B5B4B] hover:text-[#3A312A]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-[#3A312A]">
                            {formatPrice(item.product.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <form
                onSubmit={handleCheckout}
                className="space-y-3 border-t border-[#DDD0BE] bg-[#EFE7DB] p-5"
              >
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-[#6B5B4B]">Total estimado</span>
                  <span className="text-lg font-semibold text-[#3A312A]">
                    {formatPrice(cartTotal)}
                  </span>
                </div>

                <input
                  type="text"
                  placeholder="Tu nombre"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-[#C9B9A3] bg-[#FCF9F4] px-3 py-2 text-sm outline-none focus:border-[#3A312A]"
                />

                <textarea
                  rows={2}
                  placeholder="Notas (ej: retiro en Yerba Buena, fecha del evento...)"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#C9B9A3] bg-[#FCF9F4] px-3 py-2 text-sm outline-none focus:border-[#3A312A]"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#5B6B56] px-4 py-3 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-[#495745] disabled:opacity-60"
                >
                  <MessageCircle className="h-4 w-4" />
                  {submitting ? 'Registrando pedido...' : 'Enviar pedido por WhatsApp'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
