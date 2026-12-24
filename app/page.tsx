'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, Product, Settings } from '@/lib/supabase';
import { ShoppingBag, Plus, Minus, X, MessageCircle, Trash2 } from 'lucide-react';

type CartItem = {
  product: Product;
  quantity: number;
};

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('Retiro en Yerba Buena');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transferencia');
  const [notes, setNotes] = useState('');

  const loadData = async () => {
    const [{ data: prodData }, { data: setData }] = await Promise.all([
      supabase.from('products').select('*').eq('active', true).order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);
    if (prodData) setProducts(prodData);
    if (setData) setSettings(setData);
    setLoading(false);
  };

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel('realtime-products-public')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const categories = ['Todos', ...Array.from(new Set(products.map((p) => p.category)))];
  const filteredProducts =
    selectedCategory === 'Todos'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.product.stock) return item;
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const cartTotal = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || cart.length === 0) return;
    setSubmitting(true);

    try {
      const { data, error } = await supabase.rpc('create_order_and_decrement_stock', {
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_delivery_method: deliveryMethod,
        p_delivery_address: deliveryMethod === 'Envío a domicilio' ? deliveryAddress.trim() : '',
        p_payment_method: paymentMethod,
        p_notes: notes.trim(),
        p_items: cart.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      });

      if (error) {
        alert(error.message || 'No se pudo registrar el pedido. Verificá el stock disponible.');
        setSubmitting(false);
        return;
      }

      const orderNumber = data?.order_number || '';
      const lines = [
        `Hola! Quiero hacer el pedido *#${orderNumber}* en *María Medina Home & Deco*:`,
        '',
        ...cart.map(
          (i) =>
            `• ${i.quantity}x ${i.product.name} (${i.product.unit_label}) - ${formatPrice(
              i.product.price * i.quantity
            )}`
        ),
        '',
        `*Total:* ${formatPrice(cartTotal)}`,
        `*Nombre:* ${customerName.trim()}`,
        customerPhone.trim() ? `*Teléfono:* ${customerPhone.trim()}` : '',
        `*Entrega:* ${deliveryMethod}${
          deliveryMethod === 'Envío a domicilio' && deliveryAddress.trim()
            ? ` (${deliveryAddress.trim()})`
            : ''
        }`,
        `*Medio de pago:* ${paymentMethod}`,
        paymentMethod === 'Transferencia' && settings.bank_alias
          ? `_(Alias: ${settings.bank_alias})_`
          : '',
        notes.trim() ? `*Notas:* ${notes.trim()}` : '',
      ].filter(Boolean);

      const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
        lines.join('\n')
      )}`;

      setCart([]);
      setCartOpen(false);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setNotes('');
      await loadData();
      window.open(waUrl, '_blank');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-neutral-900">
      <header className="sticky top-0 z-30 border-b border-dotted border-neutral-300 bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-dotted border-neutral-800 bg-white font-serif text-lg font-bold tracking-tight">
              M
            </div>
            <div className="leading-tight">
              <h1 className="font-serif text-lg tracking-wide">María Medina</h1>
              <p className="text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                Home &amp; Deco
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="hidden text-xs uppercase tracking-widest text-neutral-500 hover:text-neutral-900 sm:inline"
            >
              Stock
            </Link>
            <button
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 rounded-full border border-neutral-900 bg-neutral-900 px-4 py-2 text-xs uppercase tracking-wider text-white transition hover:bg-neutral-800"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Carrito</span>
              {cartCount > 0 && (
                <span className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-neutral-900">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="mb-2 text-xs uppercase tracking-[0.28em] text-neutral-500">
          Yerba Buena &amp; San Miguel de Tucumán
        </p>
        <h2 className="font-serif text-4xl font-normal tracking-tight sm:text-5xl">
          Detalles pensados para vestir tu mesa
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm text-neutral-600">
          Individuales, posavasos y decoración para el hogar. Armá tu carrito y envianos tu pedido directamente por WhatsApp.
        </p>
      </section>

      <div className="mx-auto mb-8 flex max-w-6xl flex-wrap justify-center gap-2 px-4">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full border px-4 py-1.5 text-xs uppercase tracking-wider transition ${
              selectedCategory === cat
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        {loading ? (
          <p className="py-20 text-center text-sm text-neutral-500">Cargando catálogo...</p>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dotted border-neutral-300 bg-white py-16 text-center">
            <p className="font-serif text-xl text-neutral-800">Próximamente nuevos productos</p>
            <p className="mt-2 text-sm text-neutral-500">
              Cargá tus productos desde el{' '}
              <Link href="/admin" className="underline">
                panel de stock
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <Link href={`/producto/${product.id}`} className="relative block aspect-square w-full bg-neutral-100">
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
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] uppercase tracking-wider text-neutral-700 backdrop-blur">
                      {product.category}
                    </span>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/producto/${product.id}`}>
                        <h3 className="font-serif text-lg leading-snug hover:underline">{product.name}</h3>
                      </Link>
                      <span className="whitespace-nowrap text-base font-semibold">
                        {formatPrice(product.price)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">{product.unit_label}</p>
                    {product.description && (
                      <p className="mt-2 line-clamp-2 text-xs text-neutral-600">
                        {product.description}
                      </p>
                    )}

                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span
                        className={`text-xs font-medium ${
                          outOfStock
                            ? 'text-red-600'
                            : product.stock <= 5
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {outOfStock ? 'Sin stock' : `Stock: ${product.stock}`}
                      </span>
                      <button
                        disabled={outOfStock}
                        onClick={() => addToCart(product)}
                        className="rounded-full border border-neutral-900 bg-neutral-900 px-4 py-2 text-xs uppercase tracking-wider text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-neutral-200 disabled:text-neutral-500"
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

      <footer className="border-t border-dotted border-neutral-300 bg-white py-8 text-center text-xs text-neutral-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-2 px-4 sm:flex-row sm:justify-between">
          <p className="font-serif text-sm text-neutral-800">María Medina Home &amp; Deco</p>
          <a
            href={`https://instagram.com/${settings.instagram.replace('@', '')}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-neutral-900"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
            </svg>
            {settings.instagram}
          </a>
          <Link href="/admin" className="underline hover:text-neutral-900">
            Acceso Administración
          </Link>
        </div>
      </footer>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-dotted border-neutral-300 px-5 py-4">
              <h2 className="font-serif text-xl">Tu pedido</h2>
              <button
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1 hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <p className="py-16 text-center text-sm text-neutral-500">
                  Tu carrito está vacío.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-dotted divide-neutral-200">
                    {cart.map(({ product, quantity }) => (
                      <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{product.name}</p>
                          <p className="text-xs text-neutral-500">
                            {formatPrice(product.price)} · {product.unit_label}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQty(product.id, -1)}
                            className="rounded-full border border-neutral-300 p-1 hover:bg-neutral-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm">{quantity}</span>
                          <button
                            onClick={() => updateQty(product.id, 1)}
                            className="rounded-full border border-neutral-300 p-1 hover:bg-neutral-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setCart((prev) => prev.filter((i) => i.product.id !== product.id))
                            }
                            className="ml-1 text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <form onSubmit={handleCheckout} className="mt-6 space-y-3 border-t border-dotted border-neutral-300 pt-5">
                    <div>
                      <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                        Tu nombre *
                      </label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ej: Ana López"
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                        Teléfono (opcional)
                      </label>
                      <input
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ej: 381..."
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                        Entrega
                      </label>
                      <select
                        value={deliveryMethod}
                        onChange={(e) => setDeliveryMethod(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      >
                        <option>Retiro en Yerba Buena</option>
                        <option>Retiro en San Miguel de Tucumán</option>
                        <option>Envío a domicilio</option>
                      </select>
                    </div>
                    {deliveryMethod === 'Envío a domicilio' && (
                      <div>
                        <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                          Dirección de envío
                        </label>
                        <input
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Calle, altura, barrio/ciudad"
                          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                        Medio de pago
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      >
                        <option>Transferencia</option>
                        <option>Efectivo</option>
                      </select>
                      {paymentMethod === 'Transferencia' && (settings.bank_alias || settings.bank_cbu) && (
                        <div className="mt-2 rounded-lg bg-[#FAF8F5] p-2.5 text-xs text-neutral-700">
                          {settings.bank_alias && <p><strong>Alias:</strong> {settings.bank_alias}</p>}
                          {settings.bank_cbu && <p><strong>CBU:</strong> {settings.bank_cbu}</p>}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs uppercase tracking-wider text-neutral-600">
                        Notas (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Algún detalle o color que prefieras"
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 text-base font-semibold">
                      <span>Total</span>
                      <span>{formatPrice(cartTotal)}</span>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {submitting ? 'Registrando pedido...' : 'Enviar pedido por WhatsApp'}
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
