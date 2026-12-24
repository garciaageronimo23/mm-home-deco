'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase, Product, Settings } from '@/lib/supabase';
import {
  MessageCircle,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  Camera,
} from 'lucide-react';

interface CartItem {
  product: Product;
  quantity: number;
}

function CatalogoContent() {
  const searchParams = useSearchParams();
  const initialCat = (searchParams.get('categoria') || 'TODAS').toUpperCase();

  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCat);
  }, [initialCat]);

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
      {/* Header igual al de la página principal */}
      <header className="sticky top-0 z-30 border-b border-dotted border-[#C9B9A3] bg-[#F7F2EA]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="María Medina Home & Deco"
              className="h-11 w-11 rounded-full bg-white object-cover shadow-sm"
            />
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
            <Link href="/#categorias" className="transition hover:text-[#3A312A]">
              Categorías
            </Link>
            <Link href="/#destacados" className="transition hover:text-[#3A312A]">
              Destacados
            </Link>
            <Link href="/catalogo" className="font-medium text-[#3A312A] transition hover:opacity-75">
              Catálogo
            </Link>
            <Link href="/#como-comprar" className="transition hover:text-[#3A312A]">
              Cómo comprar
            </Link>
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

      {/* Título y filtros */}
      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-10 flex flex-col justify-between gap-5 border-b border-dotted border-[#C9B9A3] pb-8 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#7A6B5D]">
              María Medina Home &amp; Deco
            </p>
            <h1 className="mt-1 font-serif text-4xl text-[#3A312A]">Catálogo</h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-[11px] uppercase tracking-wider transition ${
                  selectedCategory === cat
                    ? 'border-[#3A312A] bg-[#3A312A] text-[#FCF9F4]'
                    : 'border-[#C9B9A3] bg-[#FCF9F4] text-[#6B5B4B] hover:border-[#3A312A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-[#7A6B5D]">
            Cargando catálogo...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C9B9A3] bg-[#FCF9F4] py-16 text-center">
            <p className="font-serif text-xl text-[#3A312A]">
              Próximamente en esta categoría
            </p>
            <p className="mt-1 text-xs text-[#7A6B5D]">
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
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DDD0BE] bg-[#FCF9F4] transition hover:shadow-md"
                >
                  <Link href={`/producto/${product.id}`} className="block">
                    <div className="relative aspect-square w-full overflow-hidden bg-[#EFE7DB]">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl text-[#C9B9A3]">
                          MM · H&amp;D
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A6B5D]">
                      {product.category}
                    </p>
                    <Link href={`/producto/${product.id}`}>
                      <h2 className="mt-1 font-serif text-xl text-[#3A312A] hover:underline">
                        {product.name}
                      </h2>
                    </Link>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-lg font-semibold text-[#3A312A]">
                        {formatPrice(product.price)}
                      </span>
                      <span className="rounded-full bg-[#EFE7DB] px-2.5 py-0.5 text-[11px] text-[#6B5B4B]">
                        {product.unit_label}
                      </span>
                    </div>

                    <p
                      className={`mt-2 text-xs font-medium ${
                        outOfStock ? 'text-red-700' : 'text-[#5B6B56]'
                      }`}
                    >
                      {outOfStock ? 'Sin stock por el momento' : 'Disponible'}
                    </p>

                    <div className="mt-auto flex gap-2 pt-4">
                      <Link
                        href={`/producto/${product.id}`}
                        className="flex-1 rounded-full border border-[#B8A690] py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-[#3A312A] transition hover:border-[#3A312A]"
                      >
                        Ver detalle
                      </Link>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product)}
                        className="flex-1 rounded-full bg-[#3A312A] py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#FCF9F4] transition hover:bg-[#52453A] disabled:cursor-not-allowed disabled:bg-[#DDD0BE] disabled:text-[#8C7A68]"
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
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-dotted border-[#C9B9A3] bg-[#EFE7DB] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="María Medina Home & Deco"
              className="h-9 w-9 rounded-full bg-white object-cover"
            />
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

export default function CatalogoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7F2EA] text-sm text-[#7A6B5D]">
          Cargando catálogo...
        </div>
      }
    >
      <CatalogoContent />
    </Suspense>
  );
}
