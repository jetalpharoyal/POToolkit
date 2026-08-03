import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Crucible', description: 'Intent-Formation Layer for Agentic Delivery' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
