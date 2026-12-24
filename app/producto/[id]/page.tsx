'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase, Product, Settings } from '@/lib/supabase';
import {
  ArrowLeft,
  MessageCircle,
  ShieldCheck,
  Truck,
  ShoppingBag,
  Plus,
  Minus,
} from 'lucide-react';

function ProductDetailContent() {
  const params = useParams();
  const id = String(params?.id || '');

  const [product, setProduct] = useState<Product | null>(null);
  const [settings, setSettings] = useState<Settings>({
    id: 1,
    whatsapp_number: '5493814012139',
    instagram: '@mariamedina_homedeco',
    bank_alias: '',
    bank_cbu: '',
  });
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const loadProduct = async () => {
      if (!id) {
        setLoading(false);
        return;
      }

      const [{ data: prodData }, { data: setData }] = await Promise.all([
        supabase.from('products').select('*').eq('id', id).single(),
        supabase.from('settings').select('*').eq('id', 1).single(),
      ]);

      if (prodData) setProduct(prodData);
      if (setData) setSettings(setData);
      setLoading(false);
    };

    loadProduct();
  }, [id]);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  const handleWhatsAppOrder = () => {
    if (!product) return;
    const total = product.price * quantity;
    const lines = [
      `Hola! Me interesa pedir en *María Medina Home & Deco*:`,
      '',
      `• ${quantity}x ${product.name} (${product.unit_label}) - ${formatPrice(total)}`,
      '',
      `*Total estimado:* ${formatPrice(total)}`,
    ];
    const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
      lines.join('\n')
    )}`;
    window.open(waUrl, '_blank');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-neutral-500">
        Cargando producto...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 text-center">
        <h1 className="font-serif text-2xl text-neutral-900">Producto no encontrado</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Es posible que haya sido pausado o eliminado del catálogo.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-neutral-900 bg-neutral-900 px-5 py-2.5 text-xs uppercase tracking-wider text-white transition hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-neutral-900">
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

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs uppercase tracking-wider text-neutral-700 transition hover:border-neutral-900 hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al catálogo
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <nav className="mb-6 flex items-center gap-2 text-xs text-neutral-500">
          <Link href="/" className="hover:text-neutral-900">
            Inicio
          </Link>
          <span>/</span>
          <span className="uppercase tracking-wider">{product.category}</span>
          <span>/</span>
          <span className="truncate text-neutral-900">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="relative aspect-square w-full bg-neutral-100">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-3xl text-neutral-300">
                  M · H&amp;D
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              {product.category}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-2xl font-semibold">{formatPrice(product.price)}</span>
              <span className="rounded-full bg-neutral-200/70 px-3 py-0.5 text-xs text-neutral-700">
                {product.unit_label}
              </span>
            </div>

            <p
              className={`mt-3 text-xs font-medium ${
                outOfStock
                  ? 'text-red-600'
                  : product.stock <= 5
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            >
              {outOfStock
                ? 'Sin stock por el momento'
                : `Stock disponible: ${product.stock} ${
                    product.stock === 1 ? 'unidad/pack' : 'unidades/packs'
                  }`}
            </p>

            {product.description && (
              <div className="mt-6 border-t border-dotted border-neutral-300 pt-5">
                <h2 className="text-xs uppercase tracking-wider text-neutral-500">
                  Descripción
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                  {product.description}
                </p>
              </div>
            )}

            <div className="mt-6 space-y-4 border-t border-dotted border-neutral-300 pt-5">
              {!outOfStock && (
                <div className="flex items-center gap-4">
                  <span className="text-xs uppercase tracking-wider text-neutral-600">
                    Cantidad
                  </span>
                  <div className="flex items-center rounded-full border border-neutral-300 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2 text-neutral-600 hover:text-neutral-900"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      className="p-2 text-neutral-600 hover:text-neutral-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleWhatsAppOrder}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-6 py-3.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500"
              >
                <MessageCircle className="h-4 w-4" />
                {outOfStock ? 'Agotado' : 'Pedir por WhatsApp'}
              </button>

              <Link
                href="/"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-neutral-900 bg-white px-6 py-3 text-xs font-medium uppercase tracking-wider text-neutral-900 transition hover:bg-neutral-100"
              >
                <ShoppingBag className="h-4 w-4" />
                Seguir viendo productos
              </Link>
            </div>

            <div className="mt-8 space-y-3 border-t border-dotted border-neutral-300 pt-5 text-xs text-neutral-600">
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-800" />
                <div>
                  <p className="font-medium text-neutral-900">Entregas y retiros</p>
                  <p>Retiro en Yerba Buena / San Miguel de Tucumán, o envío a domicilio.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-800" />
                <div>
                  <p className="font-medium text-neutral-900">Medios de pago</p>
                  <p>Efectivo o transferencia bancaria.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-neutral-500">
          Cargando producto...
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}
