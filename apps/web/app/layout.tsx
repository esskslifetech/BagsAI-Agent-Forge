/**
 * @fileoverview Root Layout - Production Implementation
 * @description Application shell providing global providers, theming,
 * font optimization, metadata management, and structural foundations.
 * Implements enterprise-grade performance with strategic resource loading.
 * 
 * @author AgentForge Team
 * @version 5.0.0
 * @license MIT
 * 
 * @architecture
 * - Server-side rendering optimized for Core Web Vitals
 * - Strategic font loading with next/font for zero layout shift
 * - Theme-aware design system with CSS custom properties
 * - Comprehensive SEO/OG/Twitter card metadata
 * - Structured data for rich snippets
 * - Accessibility-first semantic HTML structure
 */

import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { WalletProviders } from './wallet-providers';
import './globals.css';

// ============================================================================
// FONT CONFIGURATION
// ============================================================================

/**
 * Primary UI font - Inter
 * Optimized for readability with variable font support
 * Subset: Latin + Latin Extended for internationalization
 */
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
  fallback: [
    '-apple-system',
    'BlinkMacSystemFont',
    'Segoe UI',
    'Roboto',
    'Helvetica Neue',
    'Arial',
    'sans-serif',
  ],
});

/**
 * Monospace font for code/addresses - JetBrains Mono
 * Optimized for technical content readability
 */
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains',
  fallback: [
    'ui-monospace',
    'SFMono-Regular',
    'SF Mono',
    'Menlo',
    'Consolas',
    'Liberation Mono',
    'monospace',
  ],
});

// ============================================================================
// METADATA CONFIGURATION
// ============================================================================

/**
 * Comprehensive metadata for SEO, social sharing, and discoverability
 * Follows Open Graph Protocol and Twitter Card specifications
 */
export const metadata: Metadata = {
  // =========================================================================
  // CORE METADATA
  // =========================================================================
  title: {
    default: 'AgentForge | Decentralized AI Agent Marketplace',
    template: '%s | AgentForge',
  },
  description:
    'Discover, create, and invest in AI agents on the Solana blockchain. Tokenized agent economics with decentralized governance.',
  
  // =========================================================================
  // KEYWORDS & CATEGORIZATION
  // =========================================================================
  keywords: [
    'AI agents',
    'Solana',
    'blockchain',
    'DeFi',
    'tokenization',
    'decentralized',
    'marketplace',
    'Web3',
    'crypto',
    'SOL',
    'artificial intelligence',
    'autonomous agents',
  ],
  
  authors: [{ name: 'AgentForge Team', url: 'https://agentforge.io' }],
  creator: 'AgentForge Team',
  publisher: 'AgentForge Protocol',
  
  // =========================================================================
  // SEARCH ENGINE DIRECTIVES
  // =========================================================================
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  
  // =========================================================================
  // OPEN GRAPH PROTOCOL (Facebook, LinkedIn, etc.)
  // =========================================================================
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://agentforge.io',
    siteName: 'AgentForge',
    title: 'AgentForge | Decentralized AI Agent Marketplace',
    description:
      'Discover, create, and invest in AI agents on the Solana blockchain.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'AgentForge - AI Agent Marketplace on Solana',
        type: 'image/png',
      },
    ],
  },
  
  // =========================================================================
  // TWITTER CARD SPECIFICATIONS
  // =========================================================================
  twitter: {
    card: 'summary_large_image',
    title: 'AgentForge | Decentralized AI Agent Marketplace',
    description:
      'Discover, create, and invest in AI agents on the Solana blockchain.',
    images: ['/og-image.png'],
    creator: '@agentforge',
    site: '@agentforge',
  },
  
  // =========================================================================
  // VERIFICATION & OWNERSHIP
  // =========================================================================
  verification: {
    google: 'google-site-verification-code',
    yandex: 'yandex-verification-code',
  },
  
  // =========================================================================
  // ALTERNATE FORMATS & LINKS
  // =========================================================================
  alternates: {
    canonical: 'https://agentforge.io',
    languages: {
      'en-US': 'https://agentforge.io/en',
    },
  },
  
  // =========================================================================
  // APP-SPECIFIC METADATA
  // =========================================================================
  category: 'technology',
  classification: 'Web3 Application',
  referrer: 'origin-when-cross-origin',
  
  // =========================================================================
  // ICONS & MANIFEST
  // =========================================================================
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
};

/**
 * Viewport configuration for responsive design
 * Optimized for mobile-first approach with proper scaling
 */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

// ============================================================================
// STRUCTURED DATA (JSON-LD)
// ============================================================================

/**
 * JSON-LD structured data for enhanced search appearance
 * Provides context to search engines about the application
 */
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'AgentForge',
  description:
    'Decentralized marketplace for creating, discovering, and investing in AI agents on the Solana blockchain.',
  url: 'https://agentforge.io',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Any',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  browserRequirements: 'Requires JavaScript. Requires HTML5.',
  softwareVersion: '5.0.0',
  author: {
    '@type': 'Organization',
    name: 'AgentForge Team',
    url: 'https://agentforge.io',
  },
};

// ============================================================================
// MAIN LAYOUT COMPONENT
// ============================================================================

interface RootLayoutProps {
  children: React.ReactNode;
}

/**
 * RootLayout - Application Shell Component
 * 
 * Provides the foundational structure for the entire application including:
 * - Global font loading via next/font (performance optimized)
 * - Wallet provider context for Solana integration
 * - Theme system foundation via CSS variables
 * - Semantic HTML5 structure for accessibility
 * - Structured data injection for SEO
 * 
 * @component
 * @example
 * ```tsx
 * // Usage is automatic - Next.js wraps all pages with this layout
 * <RootLayout>
 *   <PageComponent />
 * </RootLayout>
 * ```
 */
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      {/* ================================================================== */}
      {/* HEAD SECTION - Metadata & Preloads                                */}
      {/* ================================================================== */}
      <head>
        {/* Structured Data for Rich Snippets */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Preconnect to External Origins */}
        <link rel="preconnect" href="https://api.mainnet-beta.solana.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

        {/* DNS Prefetch for Latency Reduction */}
        <link rel="dns-prefetch" href="https://explorer.solana.com" />

        {/* Theme Color Meta (fallback) */}
        <meta name="theme-color" content="#4f46e5" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#6366f1" media="(prefers-color-scheme: dark)" />

        {/* Additional SEO Meta Tags */}
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="AgentForge" />
      </head>

      {/* ================================================================== */}
      {/* BODY SECTION - Main Application Container                         */}
      {/* ================================================================== */}
      <body
        className={`
          min-h-screen bg-white text-gray-900 antialiased
          ${inter.className}
          selection:bg-indigo-100 selection:text-indigo-900
          dark:bg-gray-950 dark:text-gray-100
          dark:selection:bg-indigo-900 dark:selection:text-indigo-100
        `}
        suppressHydrationWarning
      >
        {/* Skip Navigation Link for Accessibility */}
        <a
          href="#main-content"
          className="
            sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4
            focus:z-[9999] focus:px-4 focus:py-2 focus:bg-indigo-600
            focus:text-white focus:rounded-lg focus:outline-none
            focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500
          "
        >
          Skip to main content
        </a>

        {/* Wallet Provider Context */}
        <WalletProviders>
          {/* Main Content Area */}
          <main id="main-content" role="main" className="relative">
            {children}
          </main>
        </WalletProviders>

        {/* ================================================================== */}
        {/* GLOBAL OVERLAY ELEMENTS                                          */}
        {/* ================================================================== */}
        
        {/* Portal Container for Modals/Toasts */}
        <div id="overlay-root" aria-hidden="true" />

        {/* Script: Theme Detection (runs before paint) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Check for saved theme preference or system preference
                  var theme = localStorage.getItem('theme');
                  if (!theme) {
                    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  
                  // Apply theme class to prevent flash of unstyled content
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {
                  console.warn('Theme detection failed:', e);
                }
              })();
            `,
          }}
        />
      </body>
    </html>
  );
}