import type { Metadata, Viewport } from 'next';
import type * as React from 'react';
// Design-system fonts, self-hosted (no requests to Google from users' browsers).
import '@fontsource/archivo/400.css';
import '@fontsource/archivo/500.css';
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/700.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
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
  themeColor: '#0a1c42',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="es-HN">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
