import type { Metadata, Viewport } from 'next';
import './globals.css';
import { MobileViewport } from '@/components/game/mobile-viewport';
import { CopyGuard } from '@/components/game/copy-guard';
import { TurnSignal } from '@/components/game/turn-signal';
import { themeScript } from '@/lib/theme-script';
import { InstallGate } from '@/components/pwa/install-gate';
export const metadata: Metadata = {
  title: 'Gamehub — Your little corner of play',
  description:
    'A collection of games to play together or on your own.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Gamehub', statusBarStyle: 'default' },
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#1b1713' },
    { color: '#f8f7f2' },
  ],
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.gamehubInstallPrompt=e;window.dispatchEvent(new Event('gamehub-install-ready'))})` }} />
      </head>
      <body>
        <InstallGate>
          {children}
          <MobileViewport />
          <CopyGuard />
          <TurnSignal />
        </InstallGate>
      </body>
    </html>
  );
}
