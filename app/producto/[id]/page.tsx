'use client';

import { useEffect, useState } from 'react';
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
export const instant = false;
export default function ProductDetailPage() {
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
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const [{ data: prod }, { data: set }] = await Promise.all([
        supabase.from('products').select('*').eq('id', id).single(),
        supabase.from('settings').select('*').eq('id', 1).single(),
      ]);
      if (prod) setProduct(prod);
      if (set) setSettings(set);
      setLoading(false);
    };
    load();
  }, [id]);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-neutral-500">
        Cargando producto...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FAF8F5] px-4 text-center">
        <p className="font-serif text-2xl">Producto no encontrado</p>
        <Link
          href="/"
          className="rounded-full bg-neutral-900 px-5 py-2 text-xs uppercase tracking-wider text-white"
        >
          Volver a la tienda
        </Link>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;
  const waText = `Hola! Quiero consultar/pedir *${qty}x ${product.name}* (${product.unit_label}) - ${formatPrice(
    product.price * qty
  )} en *María Medina Home & Deco*.`;
  const waUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(waText)}`;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-neutral-900">
      {/* Header minimalista */}
      <header className="sticky top-0 z-30 border-b border-dotted border-neutral-300 bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-dotted border-neutral-800 bg-white font-serif text-lg font-bold tracking-tight">
              M
            </div>
            <div className="leading-tight">
              <h1 className="font-serif text-lg tracking-wide">María Medina</h1>
              <p className="text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                Home &amp; Deco
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs uppercase tracking-wider text-neutral-800 hover:border-neutral-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al catálogo
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Breadcrumb */}
        <nav className="mb-8 text-xs text-neutral-500">
          <Link href="/" className="hover:text-neutral-900">
            Inicio
          </Link>
          <span className="mx-2">/</span>
          <span className="uppercase">{product.category}</span>
          <span className="mx-2">/</span>
          <span className="font-medium text-neutral-900">{product.name}</span>
        </nav>

        {/* Grilla 2 columnas */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          {/* Columna izquierda: foto grande */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className="aspect-square w-full overflow-hidden rounded-xl bg-neutral-100">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-3xl text-neutral-300">
                  M · H&amp;D
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha: info y compra */}
          <div className="flex flex-col justify-start">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              {product.category}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight sm:text-4xl">
              {product.name}
            </h2>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{formatPrice(product.price)}</span>
              <span className="rounded-full border border-neutral-300 bg-white px-3 py-0.5 text-xs text-neutral-700">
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
                : `Stock disponible: ${product.stock} ${product.stock === 1 ? 'pack' : 'packs'}`}
            </p>

            {product.description && (
              <div className="mt-6 border-t border-dotted border-neutral-300 pt-5">
                <h3 className="mb-1.5 text-xs uppercase tracking-wider text-neutral-500">
                  Descripción
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-700">
                  {product.description}
                </p>
              </div>
            )}

            {/* Selector de cantidad + botón WhatsApp */}
            <div className="mt-8 space-y-4">
              {!outOfStock && (
                <div className="flex items-center gap-3">
                  <span className="text-xs uppercase tracking-wider text-neutral-600">
                    Cantidad:
                  </span>
                  <div className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-2 py-1">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="rounded-full p-1 hover:bg-neutral-100"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                      className="rounded-full p-1 hover:bg-neutral-100"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <a
                href={outOfStock ? undefined : waUrl}
                target="_blank"
                rel="noreferrer"
                className={`flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium uppercase tracking-wider text-white transition ${
                  outOfStock
                    ? 'cursor-not-allowed bg-neutral-300'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                <MessageCircle className="h-4 w-4" />
                {outOfStock ? 'Agotado' : 'Pedir por WhatsApp'}
              </a>

              <Link
                href="/"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-neutral-900 bg-white px-6 py-3 text-xs font-medium uppercase tracking-wider text-neutral-900 transition hover:bg-neutral-900 hover:text-white"
              >
                <ShoppingBag className="h-4 w-4" />
                Seguir viendo productos
              </Link>
            </div>

            {/* Info de confianza */}
            <div className="mt-8 space-y-4 border-t border-dotted border-neutral-300 pt-6 text-xs text-neutral-600">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-800" />
                <div>
                  <p className="font-medium text-neutral-900">Entregas y retiros</p>
                  <p>Retiro en Yerba Buena / San Miguel de Tucumán, o envío a domicilio.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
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
