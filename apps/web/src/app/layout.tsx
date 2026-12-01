import type { Metadata, Viewport } from 'next';
import type * as React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Logística Integral',
    template: '%s · Logística Integral',
  },
  description: 'Planeación y ejecución de fletes para las empresas del grupo.',
  applicationName: 'Logística Integral',
  appleWebApp: { capable: true, title: 'Logística Integral', statusBarStyle: 'default' },
  icons: {
    icon: '/icon.svg',
    apple: '/pwa-icon/180',
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#1e3a8a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="es-HN">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
