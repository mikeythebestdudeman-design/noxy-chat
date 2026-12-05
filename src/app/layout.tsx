import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Noxy Chat', description: 'Multi-provider AI chat' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className="dark"><body className="font-sans antialiased">{children}</body></html>;
}
