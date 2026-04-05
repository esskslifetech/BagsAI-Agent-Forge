import './globals.css';
import type { Metadata } from 'next';
import { WalletProviders } from './wallet-providers';

export const metadata: Metadata = {
  title: 'AgentForge',
  description: 'Agent marketplace (Devnet MVP)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProviders>{children}</WalletProviders>
      </body>
    </html>
  );
}
