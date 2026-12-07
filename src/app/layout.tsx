import type { Metadata } from 'next';
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GFL2: Exilium — Build Card Generator',
  description:
    'Privacy-first, 100% client-side Girls\' Frontline 2: Exilium T-Doll build card generator with shareable links and local screenshot OCR.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans antialiased bg-[#070b12] text-slate-100 tactical-grid selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
