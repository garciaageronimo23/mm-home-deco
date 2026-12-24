import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'María Medina Home & Deco',
  description:
    'Platos de sitio, portacubiertos y servilletas descartables con diseños exclusivos en Tucumán.',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
