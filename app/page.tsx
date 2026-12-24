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
  Instagram,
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
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('TODAS');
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
      setLoading(false);
    };

    loadData();
  }, []);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const availableCategories = useMemo(() => {
    const base = ['TODAS', 'PLATOS DE SITIO', 'PORTACUBIERTOS', 'SERVILLETAS'];
    const fromDb = products.map((p) => (p.category || '').toUpperCase()).filter(Boolean);
    return Array.from(new Set([...base, ...fromDb]));
  }, [products]);

  const featuredProducts = useMemo(() => {
    return products.filter((p) => p.stock > 0).slice(0, 3);
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'TODAS') return products;
    return products.filter(
      (p) => (p.category || '').toUpperCase() === selectedCategory.toUpperCase()
    );
  }, [products, selectedCategory]);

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

  const goToCategory = (cat: string) => {
    setSelectedCategory(cat);
    const el = document.getElementById('catalogo');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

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
    <div className="min-h-screen bg-[#FAF8F5] text-neutral-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-dotted border-neutral-300 bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dotted border-neutral-800 bg-white font-serif text-lg font-bold tracking-tight">
              M
            </div>
            <div className="leading-tight">
              <p className="font-serif text-base tracking-wide">María Medina</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                Home &amp; Deco
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs uppercase tracking-wider text-neutral-600 md:flex">
            <a href="#categorias" className="transition hover:text-neutral-900">
              Categorías
            </a>
            <a href="#destacados" className="transition hover:text-neutral-900">
              Destacados
            </a>
            <a href="#catalogo" className="transition hover:text-neutral-900">
              Catálogo
            </a>
            <a href="#como-comprar" className="transition hover:text-neutral-900">
              Cómo comprar
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full border border-neutral-900 bg-white px-4 py-2 text-xs font-medium uppercase tracking-wider text-neutral-900 transition hover:bg-neutral-900 hover:text-white"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Pedido</span>
            {cartCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-semibold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Hero Editorial */}
      <section className="relative overflow-hidden border-b border-dotted border-neutral-300 bg-[#F4EFE8]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 md:grid-cols-12 md:py-24">
          <div className="md:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white/80 px-3.5 py-1 text-[10px] uppercase tracking-[0.2em] text-neutral-600">
              <MapPin className="h-3 w-3" />
              Tucumán · Envíos &amp; Retiros
            </span>

            <h1 className="mt-5 font-serif text-4xl leading-tight tracking-tight text-neutral-900 sm:text-5xl md:text-6xl">
              Detalles que visten tu mesa con calidez.
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Platos de sitio, portacubiertos y servilletas con diseños exclusivos para
              transformar tus encuentros, celebraciones y comidas de todos los días.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#catalogo"
                className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-neutral-800"
              >
                Ver catálogo
                <ArrowRight className="h-3.5 w-3.5" />
              </a>

              <a
                href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
                  'Hola! Quiero consultar por productos de María Medina Home & Deco.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-900 bg-white px-6 py-3.5 text-xs font-medium uppercase tracking-wider text-neutral-900 transition hover:bg-neutral-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-700" />
                Consultar por WhatsApp
              </a>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white p-3 shadow-sm">
              <div className="aspect-square w-full overflow-hidden rounded-2xl bg-neutral-100">
                {featuredProducts[0]?.image_url ? (
                  <img
                    src={featuredProducts[0].image_url}
                    alt={featuredProducts[0].name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    <span className="font-serif text-4xl text-neutral-300">M · H&amp;D</span>
                    <p className="mt-2 text-xs uppercase tracking-[0.2em] text-neutral-400">
                      Colección 2026
                    </p>
                  </div>
                )}
              </div>
              {featuredProducts[0] && (
                <div className="flex items-center justify-between px-2 pb-1 pt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Destacado
                    </p>
                    <p className="font-serif text-base text-neutral-900">
                      {featuredProducts[0].name}
                    </p>
                  </div>
                  <Link
                    href={`/producto/${featuredProducts[0].id}`}
                    className="rounded-full border border-neutral-300 px-3.5 py-1.5 text-[11px] font-medium text-neutral-800 transition hover:border-neutral-900 hover:bg-neutral-900 hover:text-white"
                  >
                    Ver
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section className="border-b border-dotted border-neutral-300 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:grid-cols-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F4EFE8] text-neutral-800">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900">
                Estampas exclusivas
              </p>
              <p className="text-xs text-neutral-500">Diseños cuidados en cada colección.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F4EFE8] text-neutral-800">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900">
                Retiros y envíos
              </p>
              <p className="text-xs text-neutral-500">Yerba Buena y San Miguel de Tucumán.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F4EFE8] text-neutral-800">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900">
                Atención directa
              </p>
              <p className="text-xs text-neutral-500">Coordinás tu pedido por WhatsApp.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categorías */}
      <section id="categorias" className="mx-auto max-w-6xl px-4 py-14">
        <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-neutral-500">
              Explorá por línea
            </p>
            <h2 className="mt-1 font-serif text-3xl text-neutral-900">Categorías</h2>
          </div>
          <button
            type="button"
            onClick={() => goToCategory('TODAS')}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-neutral-600 transition hover:text-neutral-900"
          >
            Ver todo
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => goToCategory(cat.id)}
              className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 text-left transition hover:border-neutral-900 hover:shadow-sm"
            >
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-400">
                  Línea
                </p>
                <h3 className="mt-1 font-serif text-2xl text-neutral-900">{cat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                  {cat.subtitle}
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-neutral-900">
                Explorar
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Publicaciones Destacadas */}
      {featuredProducts.length > 0 && (
        <section
          id="destacados"
          className="border-y border-dotted border-neutral-300 bg-[#F4EFE8]/60 py-14"
        >
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8">
              <p className="text-[11px] uppercase tracking-[0.22em] text-neutral-500">
                Selección de la tienda
              </p>
              <h2 className="mt-1 font-serif text-3xl text-neutral-900">
                Publicaciones destacadas
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProducts.map((product) => (
                <article
                  key={`feat-${product.id}`}
                  className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:shadow-md"
                >
                  <Link href={`/producto/${product.id}`} className="block">
                    <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl text-neutral-300">
                          M · H&amp;D
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-neutral-900 shadow-sm">
                        Destacado
                      </span>
                    </div>
                  </Link>

                  <div className="p-5">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      {product.category}
                    </p>
                    <Link href={`/producto/${product.id}`}>
                      <h3 className="mt-1 font-serif text-xl text-neutral-900 hover:underline">
                        {product.name}
                      </h3>
                    </Link>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-lg font-semibold">
                        {formatPrice(product.price)}
                      </span>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] text-neutral-600">
                        {product.unit_label}
                      </span>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <Link
                        href={`/producto/${product.id}`}
                        className="flex-1 rounded-full border border-neutral-300 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-neutral-800 transition hover:border-neutral-900"
                      >
                        Ver detalle
                      </Link>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="flex-1 rounded-full bg-neutral-900 py-2.5 text-[11px] font-medium uppercase tracking-wider text-white transition hover:bg-neutral-800"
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

      {/* Catálogo completo */}
      <section id="catalogo" className="mx-auto max-w-6xl px-4 py-14">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-neutral-500">
              Elegí tus favoritos
            </p>
            <h2 className="mt-1 font-serif text-3xl text-neutral-900">Catálogo completo</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-[11px] uppercase tracking-wider transition ${
                  selectedCategory === cat
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-neutral-500">
            Cargando catálogo...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-16 text-center">
            <p className="font-serif text-xl text-neutral-800">
              Próximamente en esta categoría
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Todavía no hay productos cargados acá. Consultanos por WhatsApp.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:shadow-md"
                >
                  <Link href={`/producto/${product.id}`} className="block">
                    <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl text-neutral-300">
                          M · H&amp;D
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      {product.category}
                    </p>
                    <Link href={`/producto/${product.id}`}>
                      <h3 className="mt-1 font-serif text-xl text-neutral-900 hover:underline">
                        {product.name}
                      </h3>
                    </Link>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-lg font-semibold">
                        {formatPrice(product.price)}
                      </span>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] text-neutral-600">
                        {product.unit_label}
                      </span>
                    </div>

                    <p
                      className={`mt-2 text-xs font-medium ${
                        outOfStock ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {outOfStock ? 'Sin stock por el momento' : 'Disponible'}
                    </p>

                    <div className="mt-auto flex gap-2 pt-4">
                      <Link
                        href={`/producto/${product.id}`}
                        className="flex-1 rounded-full border border-neutral-300 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-neutral-800 transition hover:border-neutral-900"
                      >
                        Ver detalle
                      </Link>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product)}
                        className="flex-1 rounded-full bg-neutral-900 py-2.5 text-[11px] font-medium uppercase tracking-wider text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500"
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

      {/* Cómo comprar */}
      <section
        id="como-comprar"
        className="border-t border-dotted border-neutral-300 bg-white py-14"
      >
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-10 text-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-neutral-500">
              Simple y rápido
            </p>
            <h2 className="mt-1 font-serif text-3xl text-neutral-900">Cómo comprar</h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-neutral-900 font-serif text-base">
                1
              </div>
              <h3 className="mt-4 font-serif text-xl text-neutral-900">Elegí tus productos</h3>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                Recorré platos de sitio, portacubiertos y servilletas, y sumalos a tu pedido.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-neutral-900 font-serif text-base">
                2
              </div>
              <h3 className="mt-4 font-serif text-xl text-neutral-900">Enviá por WhatsApp</h3>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                El resumen se arma automático con cantidades y total estimado.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-neutral-900 font-serif text-base">
                3
              </div>
              <h3 className="mt-4 font-serif text-xl text-neutral-900">Coordinamos la entrega</h3>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                Retiro en Yerba Buena / San Miguel de Tucumán o envío a domicilio.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-dotted border-neutral-300 bg-[#FAF8F5] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-dotted border-neutral-800 bg-white font-serif text-base font-bold">
              M
            </div>
            <div className="leading-tight">
              <p className="font-serif text-sm tracking-wide">María Medina</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                Home &amp; Deco
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs text-neutral-600">
            <a
              href={`https://instagram.com/${(settings.instagram || '').replace('@', '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition hover:text-neutral-900"
            >
              <Instagram className="h-4 w-4" />
              {settings.instagram}
            </a>
            <a
              href={`https://wa.me/${settings.whatsapp_number}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition hover:text-neutral-900"
            >
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              WhatsApp
            </a>
          </div>

          <p className="text-[11px] text-neutral-500">
            © {new Date().getFullYear()} María Medina Home &amp; Deco · Tucumán
          </p>
        </div>
      </footer>

      {/* Drawer del carrito */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <h2 className="font-serif text-xl text-neutral-900">Tu pedido</h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <p className="py-12 text-center text-sm text-neutral-500">
                  Todavía no agregaste productos a tu pedido.
                </p>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex gap-3 rounded-xl border border-neutral-200 p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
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
                            <p className="font-serif text-sm text-neutral-900">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {item.product.unit_label}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-full border border-neutral-300">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, -1)}
                              className="p-1 text-neutral-600 hover:text-neutral-900"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-medium">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, 1)}
                              className="p-1 text-neutral-600 hover:text-neutral-900"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold">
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
                className="space-y-3 border-t border-neutral-200 bg-[#FAF8F5] p-5"
              >
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-neutral-600">Total estimado</span>
                  <span className="text-lg font-semibold">{formatPrice(cartTotal)}</span>
                </div>

                <input
                  type="text"
                  placeholder="Tu nombre"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900"
                />

                <textarea
                  rows={2}
                  placeholder="Notas (ej: retiro en Yerba Buena, fecha del evento...)"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-emerald-800 disabled:opacity-60"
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
