import type { Metadata, Viewport } from 'next';
import './globals.css';
import { LayoutTransition } from '@/components/ui/PageTransition';
import { ReduceMotionProvider } from '@/components/ui/ReduceMotionProvider';
import { LoadingProvider } from '@/context/LoadingContext';
import { NavMenu } from '@/components/nav/NavMenu';
import { NavigationLoader } from '@/components/loading/NavigationLoader';
import { LoadingScreen } from '@/components/loading/LoadingScreen';
import { ClientErrorBoundary } from '@/components/game/ClientErrorBoundary';
import { AccessibilityEnforcer } from '@/components/ui/AccessibilityEnforcer';
import { UpdateBanner } from '@/components/ui/UpdateBanner';
import { GameVolume } from '@/components/ui/GameVolume';
import { LandscapeGate } from '@/components/ui/LandscapeGate';

export const metadata: Metadata = {
  title: 'Astra Artillery - Jogo de Artilharia 2D',
  description: 'Jogo web original de artilharia em turnos. Calcule ângulo, potência e vento para derrotar seus oponentes.',
  keywords: ['jogo', 'artilharia', 'turnos', '2D', 'web', 'estratégia', 'astra', 'artillery'],
  authors: [{ name: 'Equipe Astra Artillery' }],
  creator: 'Equipe Astra Artillery',
  publisher: 'Astra Artillery',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: 'https://astra-artillery.vercel.app',
    title: 'Astra Artillery - Jogo de Artilharia 2D',
    description: 'Jogo web original de artilharia em turnos. Calcule ângulo, potência e vento para derrotar seus oponentes.',
    siteName: 'Astra Artillery',
    images: [
      {
        url: '/images/branding/astra-artillery-cover.png',
        width: 1536,
        height: 1024,
        alt: 'Astra Artillery - Jogo de Artilharia 2D',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Astra Artillery',
    description: 'Jogo web original de artilharia em turnos.',
    images: ['/images/branding/astra-artillery-cover.png'],
  },
  icons: {
    icon: [{ url: '/favicon.ico?astra=1', sizes: '16x16 32x32 48x48', type: 'image/x-icon' }],
    shortcut: '/favicon.ico?astra=1',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#321e31',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="antialiased">
      <head>
      </head>
      <body className="min-h-[100dvh] flex flex-col">
        <LoadingProvider>
          <NavigationLoader />
          <ReduceMotionProvider>
            <ClientErrorBoundary>
              <AccessibilityEnforcer>
                <LayoutTransition>{children}</LayoutTransition>
              </AccessibilityEnforcer>
            </ClientErrorBoundary>
          </ReduceMotionProvider>
          <NavMenu />
          <GameVolume />
          <LoadingScreen />
          <UpdateBanner />
          <LandscapeGate />
          {process.env.NODE_ENV === 'production' && <script
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator && !window.__astraServiceWorkerScheduled) {
                  window.__astraServiceWorkerScheduled = true;
                  window.addEventListener('load', () => {
                    navigator.serviceWorker.register('/sw.js')
                      .then(registration => {
                        console.log('SW registered:', registration);
                      })
                      .catch(error => {
                        console.log('SW registration failed:', error);
                      });
                  });
                }
              `,
            }}
          />}
        </LoadingProvider>
      </body>
    </html>
  );
}