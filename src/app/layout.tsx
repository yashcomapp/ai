import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import '@/styles/theme.css';
import '@/styles/components.css';
import '@/styles/modern-obsidian.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import Script from 'next/script';

import TimeTracker from '@/components/TimeTracker';
import PushNotificationManager from '@/components/PushNotificationManager';
import ToastContainer from '@/components/ToastContainer';
import SWRProvider from '@/components/SWRProvider';
import { ChatProvider } from '@/context/ChatContext';
import NavigationProgressBar from '@/components/NavigationProgressBar';

const inter = Inter({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const viewport: Viewport = {
  themeColor: '#111318',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'YASHCOM Learning OS - Dashboard',
  description: 'AI Powered Learning Journey and Exam System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} dark`}>
      <head>
        <meta name="theme-color" content="#111318" />
        <link rel="icon" href="/icons/favicon-32.png?v=2" sizes="32x32" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="YASHCOM-LOS" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />
        {/* KaTeX stylesheet and scripts preloaded for crisp math, formulas, and chemistry rendering */}
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.10/dist/katex.min.css" />
        <script src="https://cdn.jsdelivr.net/npm/katex@0.16.10/dist/katex.min.js" defer></script>
        <script src="https://cdn.jsdelivr.net/npm/katex@0.16.10/dist/contrib/mhchem.min.js" defer></script>
        <script src="https://cdn.jsdelivr.net/npm/katex@0.16.10/dist/contrib/auto-render.min.js" defer></script>
      </head>
      <body>
        <Script id="chunk-recovery" strategy="beforeInteractive">
          {`
            (function() {
              function handleChunkFailure(msg) {
                var str = String(msg || '').toLowerCase();
                if (
                  str.indexOf('loading chunk') !== -1 ||
                  str.indexOf('chunkloaderror') !== -1 ||
                  str.indexOf('failed to fetch dynamically imported module') !== -1
                ) {
                  var key = 'yc_last_chunk_reload';
                  var now = Date.now();
                  var last = sessionStorage.getItem(key);
                  if (!last || (now - parseInt(last, 10)) > 10000) {
                    sessionStorage.setItem(key, now.toString());
                    window.location.reload();
                  }
                }
              }
              window.addEventListener('error', function(e) {
                handleChunkFailure(e && e.message);
              });
              window.addEventListener('unhandledrejection', function(e) {
                handleChunkFailure(e && e.reason);
              });
            })();
          `}
        </Script>
        <Script id="register-sw" strategy="lazyOnload">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js').then(function(reg) {
                  console.log('Service Worker registered successfully:', reg.scope);
                }).catch(function(err) {
                  console.warn('Service Worker registration failed:', err);
                });
              });
            }
          `}
        </Script>
        <ThemeProvider>
          <NavigationProgressBar />
          <AuthProvider>
            <SWRProvider>
              <ChatProvider>
                <TimeTracker />
                <PushNotificationManager />
                <ToastContainer />
                <div className="app-shell">
                  {children}
                </div>
              </ChatProvider>
            </SWRProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
